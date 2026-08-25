const express = require('express');
const router = express.Router();
const satelliteController = require('../controllers/satelliteController');
const geoipController = require('../controllers/geoipController');

router.get('/satellite/list', satelliteController.getList);
router.get('/satellite/groups', satelliteController.getGroups);
router.get('/satellite/get', satelliteController.getSatellite);
router.get('/geoip', geoipController.getGeoIP);

module.exports = router;
