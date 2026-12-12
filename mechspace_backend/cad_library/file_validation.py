import json
import re
import struct
from pathlib import Path

from rest_framework import serializers


MAX_CAD_FILE_SIZE = 50 * 1024 * 1024

ALLOWED_CAD_FILES = {
    '.stl': {
        'formats': {'model/stl', 'application/sla', 'application/octet-stream', 'text/plain'},
        'format': 'STL',
    },
    '.glb': {
        'formats': {'model/gltf-binary', 'application/octet-stream'},
        'format': 'GLB',
    },
    '.gltf': {
        'formats': {'model/gltf+json', 'application/json', 'application/octet-stream', 'text/plain'},
        'format': 'GLTF',
    },
    '.step': {
        'formats': {'model/step', 'application/step', 'application/octet-stream', 'text/plain'},
        'format': 'STEP',
    },
    '.stp': {
        'formats': {'model/step', 'application/step', 'application/octet-stream', 'text/plain'},
        'format': 'STP',
    },
}

CONTROL_CHARACTERS = re.compile(r'[\x00-\x1f\x7f]')


def validate_filename(filename):
    if (
        not filename
        or len(filename) > 255
        or '/' in filename
        or '\\' in filename
        or CONTROL_CHARACTERS.search(filename)
        or filename in {'.', '..'}
    ):
        raise serializers.ValidationError(
            'Filename must be a plain name without path separators or control characters.'
        )


def validate_cad_upload(uploaded_file):
    validate_filename(uploaded_file.name)
    extension = Path(uploaded_file.name).suffix.lower()
    file_spec = ALLOWED_CAD_FILES.get(extension)
    if file_spec is None:
        raise serializers.ValidationError(
            'Unsupported format. Upload STL, GLB, GLTF, STEP, or STP files.'
        )
    if uploaded_file.size > MAX_CAD_FILE_SIZE:
        raise serializers.ValidationError('File size must not exceed 50 MB.')

    content_type = (uploaded_file.content_type or '').lower().split(';', 1)[0].strip()
    if content_type not in file_spec['formats']:
        raise serializers.ValidationError(
            'The declared content type does not match a supported CAD format.'
        )

    uploaded_file.seek(0)
    contents = uploaded_file.read()
    uploaded_file.seek(0)
    if not _content_matches_format(extension, contents):
        raise serializers.ValidationError(
            'The file contents do not match the selected CAD format.'
        )
    return file_spec['format']


def _content_matches_format(extension, contents):
    if extension == '.stl':
        return _is_binary_stl(contents) or _is_ascii_stl(contents)
    if extension in {'.step', '.stp'}:
        try:
            text = contents.decode('ascii')
        except UnicodeDecodeError:
            return False
        return (
            text.lstrip().startswith('ISO-10303-21;')
            and 'END-ISO-10303-21;' in text
        )
    if extension == '.glb':
        return _is_glb(contents)
    if extension == '.gltf':
        return _is_self_contained_gltf(contents)
    return False


def _is_binary_stl(contents):
    if len(contents) < 84:
        return False
    triangle_count = struct.unpack('<I', contents[80:84])[0]
    return triangle_count > 0 and 84 + triangle_count * 50 == len(contents)


def _is_ascii_stl(contents):
    try:
        text = contents.decode('ascii').lstrip()
    except UnicodeDecodeError:
        return False
    lowered = text.lower()
    return (
        lowered.startswith('solid')
        and 'facet normal' in lowered
        and 'endsolid' in lowered
    )


def _is_glb(contents):
    if len(contents) < 20 or contents[:4] != b'glTF':
        return False
    version, declared_length = struct.unpack('<II', contents[4:12])
    if version != 2 or declared_length != len(contents):
        return False

    chunks = []
    offset = 12
    while offset < len(contents):
        if offset + 8 > len(contents):
            return False
        chunk_length, chunk_type = struct.unpack(
            '<II',
            contents[offset:offset + 8],
        )
        chunk_end = offset + 8 + chunk_length
        if chunk_length % 4 or chunk_end > len(contents):
            return False
        chunks.append((chunk_type, contents[offset + 8:chunk_end]))
        offset = chunk_end
    if not chunks or chunks[0][0] != 0x4E4F534A:
        return False
    try:
        document = json.loads(
            chunks[0][1].decode('utf-8').rstrip(' \t\r\n\x00')
        )
    except (UnicodeDecodeError, json.JSONDecodeError):
        return False
    if not isinstance(document, dict):
        return False
    asset = document.get('asset')
    return (
        isinstance(asset, dict)
        and asset.get('version') == '2.0'
        and _references_are_embedded(document, allow_missing_buffers=True)
    )


def _is_self_contained_gltf(contents):
    try:
        document = json.loads(contents.decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return False
    if not isinstance(document, dict):
        return False
    asset = document.get('asset')
    return (
        isinstance(asset, dict)
        and asset.get('version') == '2.0'
        and _references_are_embedded(document, allow_missing_buffers=False)
    )


def _references_are_embedded(document, allow_missing_buffers):
    for collection in ('buffers', 'images'):
        values = document.get(collection, [])
        if not isinstance(values, list):
            return False
        for value in values:
            if not isinstance(value, dict):
                return False
            uri = value.get('uri')
            if uri is None:
                if collection == 'buffers' and not allow_missing_buffers:
                    return False
                if collection == 'images' and 'bufferView' not in value:
                    return False
                continue
            if not isinstance(uri, str) or not uri.startswith('data:'):
                return False
            header, separator, _ = uri.partition(',')
            if not separator or not header.endswith(';base64'):
                return False
            mime_type = header[5:-7].lower()
            allowed_mime_types = (
                {'application/octet-stream', 'application/gltf-buffer'}
                if collection == 'buffers'
                else {'image/png', 'image/jpeg', 'image/webp'}
            )
            if mime_type not in allowed_mime_types:
                return False
    return True
