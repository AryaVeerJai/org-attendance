const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employee.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { reactivationSeat } = require('../tenant/seats');

// Protect all routes
router.use(authMiddleware.protect);

// Employee can view their own profile
router.get('/profile', 
  authMiddleware.isEmployee,
  employeeController.getEmployeeProfile
);

router.patch('/update-profile', 
  authMiddleware.isEmployee,
  employeeController.updateEmployeeProfile
);

// Manager and Admin routes for employee management
router.use(authMiddleware.isManagerOrAdmin);

router.get('/', employeeController.getAllEmployees);
router.get('/:id', employeeController.getEmployeeById);
router.patch('/:id/update', reactivationSeat, employeeController.updateEmployee);
router.patch('/:id/status', reactivationSeat, employeeController.updateEmployeeStatus);
router.delete('/:id', 
  authMiddleware.restrictTo('admin', 'super_admin'),
  employeeController.deleteEmployee
);

// Department management (Admin only)
router.get('/departments/stats', 
  authMiddleware.restrictTo('admin', 'super_admin'),
  employeeController.getDepartmentStats
);

module.exports = router;