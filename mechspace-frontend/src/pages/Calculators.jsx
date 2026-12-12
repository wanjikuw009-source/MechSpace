import { cloneElement, useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';

import NaturalFrequencyCalculator from './NaturalFrequencyCalculator';
import DampingRatioCalculator from './DampingRatioCalculator';
import LogarithmicDecrementCalculator from './LogarithmicDecrementCalculator';
import SpringMassCalculator from './SpringMassCalculator';
import VibrationPeriodCalculator from './VibrationPeriodCalculator';
import ForcedVibrationCalculator from './ForcedVibrationCalculator';
import ResonanceCalculator from './ResonanceCalculator';
import ForceCalculator from './ForceCalculator';
import TorqueCalculator from './TorqueCalculator';
import WorkCalculator from './WorkCalculator';
import PressureCalculator from './PressureCalculator';
import FlowRateCalculator from './FlowRateCalculator';
import FluidDensityCalculator from './FluidDensityCalculator';
import ShaftDesignCalculator from './ShaftDesignCalculator';
import GearRatioCalculator from './GearRatioCalculator';
import SpringDesignCalculator from './SpringDesignCalculator';

function Calculators() {
  const [activeCalculator, setActiveCalculator] = useState(null);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');

  useEffect(() => {
    let isActive = true;

    const loadProjects = async () => {
      try {
        const response = await api.get('projects/');

        if (isActive) {
          setProjects(
            response.data.filter((project) => project.access_role === 'owner')
          );
          setProjectsError('');
        }
      } catch (error) {
        if (isActive) {
          setProjectsError(
            getApiErrorMessage(error, 'Could not load your projects.')
          );
        }
      } finally {
        if (isActive) {
          setProjectsLoading(false);
        }
      }
    };

    loadProjects();

    return () => {
      isActive = false;
    };
  }, []);

  const calculatorCategories = [
    {
      title: "Mechanics",
      description: "Force, motion, torque and mechanical work.",
      calculators: ["Force Calculator", "Torque Calculator", "Work Calculator"],
      icon: "⚙️",
    },
    {
      title: "Mechanical Vibrations",
      description: "Analyse oscillations, natural frequencies and damping.",
      calculators: [
        "Natural Frequency Calculator",
        "Damping Ratio Calculator",
        "Logarithmic Decrement Calculator",
        "Spring-Mass System",
        "Vibration Period Calculator",
        "Forced Vibration Analysis",
        "Resonance Analysis",
      ],
      icon: "〰️",
    },
    {
      title: "Fluid Mechanics",
      description: "Pressure, flow rate and fluid properties.",
      calculators: [
        "Pressure Calculator",
        "Flow Rate Calculator",
        "Fluid Density Calculator",
      ],
      icon: "💧",
    },
    {
      title: "Machine Design",
      description: "Engineering design and component calculations.",
      calculators: [
        "Shaft Design Calculator",
        "Gear Ratio Calculator",
        "Spring Design Calculator",
      ],
      icon: "🔩",
    },
  ];

  const calculatorComponents = {
    "Force Calculator": <ForceCalculator />,
    "Torque Calculator": <TorqueCalculator />,
    "Work Calculator": <WorkCalculator />,
    "Natural Frequency Calculator": <NaturalFrequencyCalculator />,
    "Damping Ratio Calculator": <DampingRatioCalculator />,
    "Logarithmic Decrement Calculator": <LogarithmicDecrementCalculator />,
    "Spring-Mass System": <SpringMassCalculator />,
    "Vibration Period Calculator": <VibrationPeriodCalculator />,
    "Forced Vibration Analysis": <ForcedVibrationCalculator />,
    "Resonance Analysis": <ResonanceCalculator />,
    "Pressure Calculator": <PressureCalculator />,
    "Flow Rate Calculator": <FlowRateCalculator />,
    "Fluid Density Calculator": <FluidDensityCalculator />,
    "Shaft Design Calculator": <ShaftDesignCalculator />,
    "Gear Ratio Calculator": <GearRatioCalculator />,
    "Spring Design Calculator": <SpringDesignCalculator />,
  };

  return (
    <div className="calculators-page">

      <div className="dashboard-header">
        <div>
          <h1>Engineering Calculators</h1>
          <p>
            Simplify complex engineering calculations with your workspace.
          </p>
        </div>
      </div>

      <section className="card">
        <div className="file-project-select">
          <label htmlFor="calculator-project">Project</label>
          <select
            id="calculator-project"
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            disabled={projectsLoading || Boolean(projectsError) || projects.length === 0}
          >
            <option value="">Select a project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        {projectsLoading && <p>Loading your projects...</p>}
        {!projectsLoading && projectsError && (
          <p className="project-error" role="alert">{projectsError}</p>
        )}
        {!projectsLoading && !projectsError && projects.length === 0 && (
          <p>No owned projects are available. Create a project to save calculations.</p>
        )}
      </section>

      {!activeCalculator && (
        <div className="calculator-category-grid">
          {calculatorCategories.map((category) => (
            <div className="card calculator-category" key={category.title}>

              <div className="calculator-icon">
                {category.icon}
              </div>

              <h3>{category.title}</h3>

              <p>{category.description}</p>

              <div className="calculator-list">
                {category.calculators.map((calculator) => {
                  const isAvailable = Boolean(
                    calculatorComponents[calculator]
                  );

                  return (
                    <button
                      type="button"
                      className="calculator-item"
                      key={calculator}
                      disabled={!isAvailable}
                      onClick={() => setActiveCalculator(calculator)}
                    >
                      <span>{calculator}</span>
                      <span>{isAvailable ? '→' : 'Coming soon'}</span>
                    </button>
                  );
                })}
              </div>

            </div>
          ))}
        </div>
      )}

      {activeCalculator && (
        <div className="natural-frequency-section">

          <button
            type="button"
            onClick={() => setActiveCalculator(null)}
          >
            ← Back to Calculators
          </button>

          {cloneElement(calculatorComponents[activeCalculator], {
            projectId: selectedProjectId,
          })}
        </div>
      )}

      <div className="card calculator-note">
        <h3>Engineering Calculation Workspace</h3>
        <p>
          Perform calculations, review results and save your work
          alongside your engineering projects.
        </p>
      </div>

    </div>
  );
}

export default Calculators;