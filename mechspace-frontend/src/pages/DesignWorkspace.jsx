function DesignWorkspace() {
  return (
    <div className="workspace-page">

      {/* Page Header */}
      <div className="dashboard-header">
        <div>
          <h1>Design Workspace</h1>
          <p>
            Create, organize and manage your mechanical engineering designs.
          </p>
        </div>

        <button className="add-project-btn">
          + New Design
        </button>
      </div>

      {/* Design Statistics */}
      <div className="stats-grid">

        <div className="stat-card">
          <span>Total Designs</span>
          <h2>0</h2>
          <p>All saved designs</p>
        </div>

        <div className="stat-card">
          <span>In Progress</span>
          <h2>0</h2>
          <p>Ongoing designs</p>
        </div>

        <div className="stat-card">
          <span>Completed</span>
          <h2>0</h2>
          <p>Finalized designs</p>
        </div>

        <div className="stat-card">
          <span>Last Updated</span>
          <h2>--</h2>
          <p>Recent design activity</p>
        </div>

      </div>

      {/* Search and Filters */}
      <div className="workspace-controls">

        <input
          type="text"
          placeholder="Search your designs..."
        />

        <select>
          <option>All Designs</option>
          <option>In Progress</option>
          <option>Completed</option>
        </select>

        <select>
          <option>All Categories</option>
          <option>Machine Design</option>
          <option>Fluid Mechanics</option>
          <option>Thermodynamics</option>
          <option>Structural Design</option>
        </select>

      </div>

      {/* Designs Section */}
      <div className="card designs-container">

        <div className="section-heading">
          <h3>My Engineering Designs</h3>
          <span>0 Designs</span>
        </div>

        <div className="empty-state">
          <h2>📐</h2>

          <h3>No designs yet</h3>

          <p>
            Your engineering designs, technical specifications
            and saved parameters will appear here.
          </p>

          <button className="add-project-btn">
            + Create Your First Design
          </button>
        </div>

      </div>

      {/* Workspace Information */}
      <div className="card workspace-info">
        <h3>Your Design Workspace</h3>

        <p>
          Keep your engineering work organized in one place.
          Store design descriptions, technical parameters,
          calculations, notes and revision history.
        </p>
      </div>

    </div>
  );
}

export default DesignWorkspace;