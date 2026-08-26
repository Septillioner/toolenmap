const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const apiRoutes = require('./src/routes/api');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;
const LISTEN_HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json());

// Routes
app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  res.send('ToolenMap API is running');
});

app.listen(PORT, LISTEN_HOST, () => {
  console.log(`Server running on ${LISTEN_HOST}:${PORT}`);
});
