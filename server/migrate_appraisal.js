const db = require('./db');
const sql = `
CREATE TABLE IF NOT EXISTS appraisal_cycles (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  year        INTEGER NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  status      VARCHAR(20) DEFAULT 'open',
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appraisals (
  id                  SERIAL PRIMARY KEY,
  cycle_id            INTEGER REFERENCES appraisal_cycles(id),
  employee_id         INTEGER REFERENCES employees(id),
  self_rating         INTEGER CHECK (self_rating BETWEEN 1 AND 5),
  self_comments       TEXT,
  self_submitted_at   TIMESTAMP,
  manager_rating      INTEGER CHECK (manager_rating BETWEEN 1 AND 5),
  manager_comments    TEXT,
  manager_reviewed_at TIMESTAMP,
  recommended_increment_pct NUMERIC(5,2),
  status              VARCHAR(30) DEFAULT 'pending_self',
  created_at          TIMESTAMP DEFAULT NOW(),
  UNIQUE(cycle_id, employee_id)
);

CREATE TABLE IF NOT EXISTS kpi_scores (
  id           SERIAL PRIMARY KEY,
  appraisal_id INTEGER REFERENCES appraisals(id) ON DELETE CASCADE,
  kpi_name     VARCHAR(100) NOT NULL,
  self_score   INTEGER CHECK (self_score BETWEEN 1 AND 5),
  manager_score INTEGER CHECK (manager_score BETWEEN 1 AND 5)
);
`;

db.query(sql).then(() => {
  console.log('Appraisal tables created');
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
