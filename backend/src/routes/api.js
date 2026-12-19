const express = require('express');
const router = express.Router();
const satelliteController = require('../controllers/satelliteController');
const starController = require('../controllers/starController');
const geoipController = require('../controllers/geoipController');
const adminController = require('../controllers/adminController');
const { requireAdminSession } = require('../adminSession');
const {
    generalApiRateLimit,
    satelliteRateLimit,
    starRateLimit,
    geoipRateLimit,
    adminLoginRateLimit,
    adminPasswordChangeRateLimit,
} = require('../httpSecurity');
const { applyPrivateNoStore } = require('../httpCache');

router.use(generalApiRateLimit);
router.use('/admin', applyPrivateNoStore);

router.get('/satellite/list', satelliteRateLimit, satelliteController.getList);
router.get('/satellite/groups', satelliteRateLimit, satelliteController.getGroups);
router.get('/satellite/get', satelliteRateLimit, applyPrivateNoStore, satelliteController.getSatellite);
router.get('/satellite/transmitters', satelliteRateLimit, satelliteController.getTransmitters);
router.get('/stars/catalog', starRateLimit, starController.getCatalog);
router.get('/stars/search', starRateLimit, starController.search);
router.get('/geoip', geoipRateLimit, applyPrivateNoStore, geoipController.getGeoIP);

router.post('/admin/login', adminLoginRateLimit, adminController.login);
router.post('/admin/logout', adminController.logout);
router.get('/admin/me', requireAdminSession, adminController.me);
router.post('/admin/password', adminPasswordChangeRateLimit, requireAdminSession, adminController.changePassword);
router.get('/admin/status', requireAdminSession, adminController.getStatus);
router.post('/admin/sync', requireAdminSession, adminController.triggerSync);
router.post('/admin/sync/transmitters', requireAdminSession, adminController.triggerTransmitterSync);
router.post('/admin/sync/stars', requireAdminSession, adminController.triggerStarSync);
router.get('/admin/sync/status', requireAdminSession, adminController.getSyncStatus);

module.exports = router;
