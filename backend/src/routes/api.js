const express = require('express');
const router = express.Router();
const satelliteController = require('../controllers/satelliteController');
const geoipController = require('../controllers/geoipController');
const {
    generalApiRateLimit,
    satelliteRateLimit,
    geoipRateLimit,
} = require('../httpSecurity');

router.use(generalApiRateLimit);

router.get('/satellite/list', satelliteRateLimit, satelliteController.getList);
router.get('/satellite/groups', satelliteRateLimit, satelliteController.getGroups);
router.get('/satellite/get', satelliteRateLimit, satelliteController.getSatellite);
router.get('/geoip', geoipRateLimit, geoipController.getGeoIP);

module.exports = router;
