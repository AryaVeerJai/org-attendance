import { useEffect } from "react";
import LoginForm from "../components/LoginForm";
import { useNavigate } from "react-router-dom";
import "../styles/login.css";

const Login = () => {
  const navigate = useNavigate();
  useEffect(() => {
    // If user is already logged in, redirect to dashboard
    const token = localStorage.getItem("token");
    if (token) {
      console.warn("User already logged in, redirecting to dashboard");
      navigate("/dashboard");
    }
  }, []);
  return (
    <div className="login-container">
      <LoginForm />
    </div>
  );
};

export default Login;
