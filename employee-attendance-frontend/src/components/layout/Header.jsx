import { useNavigate } from "react-router-dom";

const Header = () => {
  const navigate = useNavigate();

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userDataWattn");
    navigate("/");
  };

  return (
    <header className="header">
      <span>Wattn Attendance Management System</span>
      <button onClick={logout}>Logout</button>
    </header>
  );
};

export default Header;
