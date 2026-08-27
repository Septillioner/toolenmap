const express = require('express');
const router = express.Router();
const satelliteController = require('../controllers/satelliteController');
const geoipController = require('../controllers/geoipController');
const adminController = require('../controllers/adminController');
const { requireAdminSession } = require('../adminSession');
const {
    generalApiRateLimit,
    satelliteRateLimit,
    geoipRateLimit,
    adminLoginRateLimit,
} = require('../httpSecurity');

router.use(generalApiRateLimit);

router.get('/satellite/list', satelliteRateLimit, satelliteController.getList);
router.get('/satellite/groups', satelliteRateLimit, satelliteController.getGroups);
router.get('/satellite/get', satelliteRateLimit, satelliteController.getSatellite);
router.get('/geoip', geoipRateLimit, geoipController.getGeoIP);

router.post('/admin/login', adminLoginRateLimit, adminController.login);
router.post('/admin/logout', adminController.logout);
router.get('/admin/me', requireAdminSession, adminController.me);
router.get('/admin/status', requireAdminSession, adminController.getStatus);
router.post('/admin/sync', requireAdminSession, adminController.triggerSync);
router.get('/admin/sync/status', requireAdminSession, adminController.getSyncStatus);

module.exports = router;
