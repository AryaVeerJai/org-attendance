import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import DashboardHome from "./pages/DashboardHome";
import AttendanceReport from "./pages/AttendanceReport";
import AddEmployee from "./pages/AddEmployee";
import EmployeeList from "./pages/EmployeeList";
import EditEmployee from "./pages/EditEmployee";
import EmployeeAttendance from "./pages/EmployeeAttendance";
import EmployeeLocationHistory from "./pages/EmployeeLocationHistory";
import LocationHistory from "./pages/LocationHistory";
import LiveLocation from "./pages/LiveLocation";
import Settings from "./pages/Settings";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import WebAttendanceLogin from "./pages/EmployeeWebAttendance/WebAttendanceLogin";
import WebAttendance from "./pages/EmployeeWebAttendance/WebAttendance";
import WebProfile from "./pages/EmployeeWebAttendance/WebProfile";
import WebAttendanceHistory from "./pages/EmployeeWebAttendance/WebAttendanceHistory";
import LeaveManagement from "./pages/LeaveManagement";
import InitialSetup from "./pages/InitialSetup";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/initial-setup" element={<InitialSetup />} />
        <Route path="/web-attendance-login" element={<WebAttendanceLogin />} />
        <Route path="/web-attendance" element={<ProtectedRoute><WebAttendance /></ProtectedRoute>} />
        <Route path="/web-profile" element={<ProtectedRoute><WebProfile /></ProtectedRoute>} />
        <Route path="/web-attendance-history" element={<ProtectedRoute><WebAttendanceHistory /></ProtectedRoute>} />
        <Route path="/" element={<Login />} />

        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardHome />} />
          <Route path="/attendance-report" element={<AttendanceReport />} />
          <Route path="/add-employee" element={<AddEmployee />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/employees" element={<EmployeeList />} />
          <Route path="/employees/:id/edit" element={<EditEmployee />} />
          <Route path="/live-location" element={<LiveLocation />} />
          <Route path="/employees/:employeeId/attendance" element={<EmployeeAttendance />} />
          <Route path="/employees/:employeeId/location-history"element={<EmployeeLocationHistory />}/>
          <Route path="/leave-management" element={<LeaveManagement />}/>
          {/* <Route path="/location-history" element={<LocationHistory />} /> */}
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;




