const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const express = require('express');
const apiRoutes = require('./src/routes/api');
const healthController = require('./src/controllers/healthController');
const { applyHttpSecurity } = require('./src/httpSecurity');
const { knex } = require('./src/db');

const app = express();
const PORT = process.env.PORT || 5001;
const LISTEN_HOST = process.env.HOST || '127.0.0.1';

applyHttpSecurity(app);
app.use(express.json());

// Unmetered: load balancers and uptime checks hit this.
app.get('/health', healthController.getHealth);

app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  res.send('ToolenMap API is running');
});

app.listen(PORT, LISTEN_HOST, () => {
  console.log(`Server running on ${LISTEN_HOST}:${PORT}`);
});

knex.raw('SELECT 1')
  .then(() => {
    console.log('Connected to PostgreSQL');
  })
  .catch((error) => {
    console.error('PostgreSQL connection failed:', error.message);
  });
