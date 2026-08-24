const express = require('express');
const router = express.Router();
// Earthquake Routes removed as per request
// const earthquakeController = require('../controllers/earthquakeController');
const satelliteController = require('../controllers/satelliteController');
const geoipController = require('../controllers/geoipController');

// router.get('/earthquake/faultliner', earthquakeController.getFaultLinerData);
// router.get('/earthquake/heatmap', earthquakeController.getHeatmapData);

// Satellite Routes
router.get('/satellite/list', satelliteController.getList);
router.get('/satellite/groups', satelliteController.getGroups);
router.get('/satellite/get', satelliteController.getSatellite);

// GeoIP Route
router.get('/geoip', geoipController.getGeoIP);

module.exports = router;
