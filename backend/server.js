const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const apiRoutes = require('./src/routes/api');
const { pool } = require('./src/db');

const app = express();
const PORT = process.env.PORT || 5001;
const LISTEN_HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json());

app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  res.send('ToolenMap API is running');
});

app.listen(PORT, LISTEN_HOST, () => {
  console.log(`Server running on ${LISTEN_HOST}:${PORT}`);
});

pool.query('SELECT 1')
  .then(() => {
    console.log('Connected to PostgreSQL');
  })
  .catch((error) => {
    console.error('PostgreSQL connection failed:', error.message);
  });
