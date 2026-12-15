import { useNavigate } from "react-router-dom";

const Header = () => {
  const navigate = useNavigate();

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userData");
    navigate("/");
  };

  return (
    <header className="header">
      <span>Attendance Management System</span>
      <button onClick={logout}>Logout</button>
    </header>
  );
};

export default Header;
