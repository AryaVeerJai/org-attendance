
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import LoginForm from "../components/LoginForm";
import { getSetupStatus } from "../services/setupService";

import "../styles/login.css";

const Login = () => {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        const response = await getSetupStatus();
        const status = response.data;

        if (!mounted) return;

        if (status.inconsistent) {
          setError(
            "Installation data is inconsistent. Please contact your system administrator."
          );
          setChecking(false);
          return;
        }

        if (status.setupRequired) {
          navigate("/initial-setup", { replace: true });
          return;
        }

        const token = localStorage.getItem("token");

        if (token) {
          navigate("/dashboard", { replace: true });
          return;
        }

        setChecking(false);

      } catch (err) {
        if (mounted) {
          setError(
            "Unable to connect to the server. Please check your connection."
          );
          setChecking(false);
        }
      }
    };

    initialize();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  if (checking) {
    return (
      <div className="login-container">
        Checking application setup...
      </div>
    );
  }

  if (error) {
    return (
      <div className="login-container">
        <div className="setup-error">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="login-container">
      <LoginForm />
    </div>
  );
};

export default Login;
