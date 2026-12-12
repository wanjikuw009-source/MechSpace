import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

import {
  downloadCADModel,
  getApiErrorMessage,
} from '../../api/axios';
import './CADModelViewer.css';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_RENDER_TRIANGLES = 2_000_000;
const PREVIEW_FORMATS = new Set(['STL', 'GLB', 'GLTF']);
const GLB_JSON_CHUNK = 0x4e4f534a;
const MAX_PROGRESS_UPDATE_MS = 120;

function assertEmbeddedResources(document, format) {
  if (
    !document
    || typeof document !== 'object'
    || document.asset?.version !== '2.0'
  ) {
    throw new Error('This file does not contain a supported glTF 2.0 model.');
  }

  for (const [collection, allowMissingUri] of [
    ['buffers', format === 'GLB'],
    ['images', true],
  ]) {
    const resources = document[collection] || [];
    if (!Array.isArray(resources)) {
      throw new Error('The model contains an invalid resource list.');
    }

    for (const resource of resources) {
      if (!resource || typeof resource !== 'object') {
        throw new Error('The model contains an invalid resource entry.');
      }

      if (!resource.uri) {
        if (
          !allowMissingUri
          || (collection === 'images' && resource.bufferView === undefined)
        ) {
          throw new Error('The model is missing an embedded resource.');
        }
        continue;
      }

      if (typeof resource.uri !== 'string') {
        throw new Error('The model contains an invalid resource reference.');
      }
      const commaIndex = resource.uri.indexOf(',');
      const header = commaIndex < 0 ? '' : resource.uri.slice(0, commaIndex);
      const match = /^data:([^;,]+);base64$/i.exec(header);
      if (!match) {
        throw new Error('External model resources are blocked. Upload a self-contained model.');
      }

      const mimeType = match[1].toLowerCase();
      const allowedMimeTypes = collection === 'buffers'
        ? ['application/octet-stream', 'application/gltf-buffer']
        : ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowedMimeTypes.includes(mimeType)) {
        throw new Error('This model uses an unsupported embedded resource type.');
      }
    }
  }
}

function readGLTFDocument(buffer, format) {
  if (format === 'GLTF') {
    try {
      return JSON.parse(new TextDecoder().decode(buffer));
    } catch {
      throw new Error('The GLTF file is not valid JSON.');
    }
  }

  if (buffer.byteLength < 20) {
    throw new Error('The GLB file is incomplete.');
  }
  const view = new DataView(buffer);
  if (
    view.getUint32(0, true) !== 0x46546c67
    || view.getUint32(4, true) !== 2
    || view.getUint32(8, true) !== buffer.byteLength
  ) {
    throw new Error('The GLB file header is invalid.');
  }

  let offset = 12;
  let jsonChunk = null;
  let firstChunk = true;
  while (offset < buffer.byteLength) {
    if (offset + 8 > buffer.byteLength) {
      throw new Error('The GLB file contains an incomplete chunk.');
    }
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLength;
    if (chunkLength % 4 !== 0 || chunkEnd > buffer.byteLength) {
      throw new Error('The GLB file contains an invalid chunk.');
    }
    if (firstChunk && chunkType !== GLB_JSON_CHUNK) {
      throw new Error('The GLB file is missing its JSON model description.');
    }
    if (chunkType === GLB_JSON_CHUNK) {
      if (jsonChunk) {
        throw new Error('The GLB file contains multiple JSON chunks.');
      }
      jsonChunk = buffer.slice(chunkStart, chunkEnd);
    }
    firstChunk = false;
    offset = chunkEnd;
  }
  if (offset !== buffer.byteLength || !jsonChunk) {
    throw new Error('The GLB file is incomplete.');
  }

  try {
    const jsonBytes = new Uint8Array(jsonChunk);
    let textLength = jsonBytes.length;
    while (
      textLength > 0
      && [0, 9, 10, 13, 32].includes(jsonBytes[textLength - 1])
    ) {
      textLength -= 1;
    }
    const text = new TextDecoder().decode(jsonBytes.subarray(0, textLength));
    return JSON.parse(text);
  } catch {
    throw new Error('The GLB model description is not valid JSON.');
  }
}

function countTriangles(root) {
  let triangles = 0;
  root.traverse((object) => {
    if (!object.isMesh || !object.geometry) {
      return;
    }
    const geometry = object.geometry;
    const range = geometry.drawRange;
    const availableCount = geometry.index?.count
      || geometry.attributes.position?.count
      || 0;
    const drawnCount = Number.isFinite(range.count)
      ? Math.min(range.count, availableCount)
      : availableCount;
    const instances = object.isInstancedMesh ? object.count : 1;
    triangles += Math.floor(drawnCount / 3) * instances;
  });
  return triangles;
}

function centerAndScale(root) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const size = bounds.getSize(new THREE.Vector3());
  const largestDimension = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(largestDimension) || largestDimension <= 0) {
    throw new Error('This model has no visible geometry to display.');
  }

  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 2.2 / largestDimension;
  const wrapper = new THREE.Group();
  wrapper.add(root);
  wrapper.scale.setScalar(scale);
  wrapper.position.set(
    -center.x * scale,
    -center.y * scale,
    -center.z * scale,
  );
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

function disposeCADResources(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((object) => {
    if (object.geometry && !geometries.has(object.geometry)) {
      geometries.add(object.geometry);
      object.geometry.dispose();
    }
    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    objectMaterials.filter(Boolean).forEach((material) => {
      if (materials.has(material)) {
        return;
      }
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value?.isTexture && !textures.has(value)) {
          textures.add(value);
          const bitmap = value.source?.data;
          value.dispose();
          bitmap?.close?.();
        }
      });
      material.dispose();
    });
  });
}

async function parseCADModel(buffer, format) {
  if (format === 'STL') {
    const geometry = new STLLoader().parse(buffer);
    if (!geometry.attributes.position?.count) {
      geometry.dispose();
      throw new Error('The STL file contains no triangles to display.');
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: '#7895a8',
        metalness: 0.28,
        roughness: 0.48,
      }),
    );
    if (countTriangles(mesh) > MAX_RENDER_TRIANGLES) {
      disposeCADResources(mesh);
      throw new Error('This model is too detailed to preview smoothly in a browser.');
    }
    try {
      return centerAndScale(mesh);
    } catch (error) {
      disposeCADResources(mesh);
      throw error;
    }
  }

  const document = readGLTFDocument(buffer, format);
  assertEmbeddedResources(document, format);
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (url.startsWith('data:')) {
      return url;
    }
    throw new Error('External model resources are blocked.');
  });
  const loader = new GLTFLoader(manager);
  const gltf = await loader.parseAsync(buffer, '');
  const root = gltf.scene;
  if (!root || countTriangles(root) > MAX_RENDER_TRIANGLES) {
    if (root) {
      disposeCADResources(root);
    }
    throw new Error(
      root
        ? 'This model is too detailed to preview smoothly in a browser.'
        : 'No displayable model scene was found.',
    );
  }
  try {
    return centerAndScale(root);
  } catch (error) {
    disposeCADResources(root);
    throw error;
  }
}

function ViewerScene({ object, resetKey }) {
  const controls = useRef(null);

  useEffect(() => {
    controls.current?.reset();
  }, [resetKey]);

  return (
    <>
      <color attach="background" args={['#edf1f4']} />
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#ffffff', '#9aaab6', 1.1]} />
      <directionalLight castShadow intensity={2.2} position={[4, 6, 5]} />
      <directionalLight intensity={0.7} position={[-4, 2, -3]} />
      <Grid
        args={[10, 10]}
        cellColor="#cbd5dc"
        cellSize={0.25}
        fadeDistance={12}
        fadeStrength={1.2}
        position={[0, -1.15, 0]}
        sectionColor="#aebdc7"
        sectionSize={1}
      />
      <primitive dispose={null} object={object} />
      <OrbitControls
        enableDamping
        enablePan
        enableRotate
        enableZoom
        maxDistance={8}
        minDistance={1.2}
        ref={controls}
        target={[0, 0, 0]}
      />
    </>
  );
}

function CADModelViewer({ modelId, modelVersion, format, canAccessFile }) {
  const [viewerState, setViewerState] = useState({
    requestKey: '',
    status: 'loading',
    progress: 0,
    phase: 'Preparing preview…',
    object: null,
    error: '',
  });
  const [retry, setRetry] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const normalizedFormat = (format || '').toUpperCase();
  const isSupported = PREVIEW_FORMATS.has(normalizedFormat);
  const requestKey = `${modelId}:${modelVersion}:${normalizedFormat}:${canAccessFile ? 'allowed' : 'blocked'}:${retry}`;
  const currentState = viewerState.requestKey === requestKey
    ? viewerState
    : {
      requestKey,
      status: isSupported && canAccessFile ? 'loading' : 'unavailable',
      progress: 0,
      phase: 'Preparing preview…',
      object: null,
      error: '',
    };

  useEffect(() => {
    if (!isSupported || !canAccessFile) {
      return undefined;
    }

    const controller = new AbortController();
    let activeObject = null;
    let lastProgressUpdate = 0;

    const loadModel = async () => {
      try {
        const response = await downloadCADModel(modelId, {
          signal: controller.signal,
          onDownloadProgress: (event) => {
            const now = Date.now();
            if (
              now - lastProgressUpdate < MAX_PROGRESS_UPDATE_MS
              && event.loaded !== event.total
            ) {
              return;
            }
            lastProgressUpdate = now;
            setViewerState({
              requestKey,
              status: 'loading',
              progress: event.total
                ? Math.min(100, Math.round((event.loaded / event.total) * 100))
                : 0,
              phase: 'Downloading model…',
              object: null,
              error: '',
            });
          },
        });
        if (controller.signal.aborted) {
          return;
        }

        const blob = response.data;
        if (blob.size > MAX_FILE_SIZE) {
          throw new Error('This file exceeds the 50 MB preview limit.');
        }
        setViewerState({
          requestKey,
          status: 'loading',
          progress: 100,
          phase: 'Preparing model geometry…',
          object: null,
          error: '',
        });
        await new Promise((resolve) => window.setTimeout(resolve, 0));
        if (controller.signal.aborted) {
          return;
        }
        const arrayBuffer = await blob.arrayBuffer();
        const object = await parseCADModel(arrayBuffer, normalizedFormat);
        if (controller.signal.aborted) {
          disposeCADResources(object);
          return;
        }
        activeObject = object;
        setViewerState({
          requestKey,
          status: 'ready',
          progress: 100,
          phase: 'Model ready',
          object,
          error: '',
          largeFile: blob.size > 25 * 1024 * 1024,
        });
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setViewerState({
            requestKey,
            status: 'error',
            progress: 0,
            phase: '',
            object: null,
            error: requestError.isAxiosError
              ? getApiErrorMessage(requestError, 'Could not load this model preview.')
              : requestError.message || 'Could not prepare this model for preview.',
          });
        }
      }
    };

    loadModel();
    return () => {
      controller.abort();
      if (activeObject) {
        disposeCADResources(activeObject);
      }
    };
  }, [canAccessFile, isSupported, modelId, modelVersion, normalizedFormat, requestKey]);

  const retryPreview = () => {
    setRetry((current) => current + 1);
  };

  let message = '';
  if (!isSupported) {
    message = 'Interactive preview is available for STL, GLB and GLTF files. STEP and STP files can still be downloaded when the owner allows it.';
  } else if (!canAccessFile) {
    message = 'The owner has not enabled access to this model file, so a preview is unavailable.';
  }

  return (
    <section className="cad-viewer-panel" aria-label="Interactive CAD model viewer">
      <header className="cad-viewer-toolbar">
        <div>
          <p className="cad-viewer-eyebrow">CAD inspection workspace</p>
          <h2>Interactive preview</h2>
        </div>
        {currentState.status === 'ready' && (
          <button
            className="cad-viewer-reset"
            onClick={() => setResetKey((current) => current + 1)}
            type="button"
          >
            Reset camera
          </button>
        )}
      </header>

      <div className={`cad-viewer-stage${currentState.status === 'ready' ? ' is-ready' : ''}`}>
        {!isSupported || !canAccessFile ? (
          <div className="cad-viewer-message" role="status">
            <span className="cad-viewer-file-mark" aria-hidden="true">{normalizedFormat || 'CAD'}</span>
            <p>{message}</p>
          </div>
        ) : currentState.status === 'loading' ? (
          <div className="cad-viewer-message" role="status" aria-live="polite">
            <span className="cad-viewer-spinner" aria-hidden="true" />
            <strong>{currentState.phase}</strong>
            {currentState.progress > 0 && (
              <div
                aria-label={`Model download ${currentState.progress}% complete`}
                aria-valuemax="100"
                aria-valuemin="0"
                aria-valuenow={currentState.progress}
                className="cad-viewer-progress"
                role="progressbar"
              >
                <span style={{ width: `${currentState.progress}%` }} />
              </div>
            )}
          </div>
        ) : currentState.status === 'error' ? (
          <div className="cad-viewer-message cad-viewer-message-error" role="alert">
            <strong>Preview unavailable</strong>
            <p>{currentState.error}</p>
            <button className="cad-viewer-reset" onClick={retryPreview} type="button">
              Try again
            </button>
          </div>
        ) : (
          <>
            <Canvas
              camera={{ fov: 38, near: 0.01, far: 100, position: [3.2, 2.4, 3.4] }}
              dpr={[1, 1.5]}
              fallback={(
                <div className="cad-viewer-message cad-viewer-message-error" role="alert">
                  WebGL is not available in this browser. You can still view the model details or download it if permitted.
                </div>
              )}
              frameloop="demand"
              gl={{ antialias: true, alpha: false, powerPreference: 'low-power' }}
            >
              <Suspense fallback={null}>
                <ViewerScene object={currentState.object} resetKey={resetKey} />
              </Suspense>
            </Canvas>
            <div className="cad-viewer-hint">
              <span>Drag to rotate</span>
              <span>Scroll or pinch to zoom</span>
              <span>Right-drag to pan</span>
            </div>
            {currentState.largeFile && (
              <p className="cad-viewer-performance-note" role="status">
                Large model loaded. Performance may vary by device.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default CADModelViewer;
