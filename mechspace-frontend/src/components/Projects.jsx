import { useState } from 'react'

function Projects() {
  const [projects, setProjects] = useState([])
  const [showForm, setShowForm] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: ''
  })

  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  function handleSubmit(e) {
    e.preventDefault()

    const newProject = {
      id: Date.now(),
      ...formData
    }

    setProjects([...projects, newProject])

    setFormData({
      name: '',
      description: '',
      category: ''
    })

    setShowForm(false)
  }

  function deleteProject(id) {
    setProjects(projects.filter(project => project.id !== id))
  }

  return (
    <div className="projects-page">

      <div className="section-heading">
        <div>
          <p className="eyebrow">PROJECT MANAGEMENT</p>
          <h2>My Projects</h2>
          <p>Organize and manage your engineering projects.</p>
        </div>

        <button onClick={() => setShowForm(!showForm)}>
          + New Project
        </button>
      </div>

      {showForm && (
        <form className="project-form" onSubmit={handleSubmit}>

          <h3>Create New Project</h3>

          <input
            type="text"
            name="name"
            placeholder="Project name"
            value={formData.name}
            onChange={handleChange}
            required
          />

          <select
            name="category"
            value={formData.category}
            onChange={handleChange}
            required
          >
            <option value="">Select project category</option>
            <option value="Mechanical Design">Mechanical Design</option>
            <option value="Machine Design">Machine Design</option>
            <option value="Thermodynamics">Thermodynamics</option>
            <option value="Fluid Mechanics">Fluid Mechanics</option>
            <option value="Other">Other</option>
          </select>

          <textarea
            name="description"
            placeholder="Describe your project..."
            value={formData.description}
            onChange={handleChange}
            rows="4"
          />

          <button type="submit">Save Project</button>

        </form>
      )}

      <div className="project-list">

        {projects.length === 0 ? (

          <div className="empty-state">
            <div className="empty-icon">⚙</div>
            <h3>No projects yet</h3>
            <p>Create your first engineering project.</p>
          </div>

        ) : (

          projects.map(project => (

            <div className="project-card" key={project.id}>

              <h3>{project.name}</h3>

              <span className="project-category">
                {project.category}
              </span>

              <p>{project.description || 'No description added.'}</p>

              <button onClick={() => deleteProject(project.id)}>
                Delete
              </button>

            </div>

          ))

        )}

      </div>

    </div>
  )
}

export default Projects