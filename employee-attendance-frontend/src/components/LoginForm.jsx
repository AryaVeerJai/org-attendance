import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../services/authService";

const LoginForm = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {

      const response = await loginUser({ email, password });

      // Save token (JWT)
      localStorage.setItem("token", response.token);
      // console.log("Login successful, user data:", response)
      localStorage.setItem("userDataWattn", JSON.stringify(response?.data?.user));

      // Redirect to dashboard
      navigate("/dashboard");
    } catch (err) {
      setError("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <img
        style={{margin: "auto", padding: "10px", backgroundColor: "white"}}
        src="https://wattnengineering.com/assets/wattn_logo_main_final.webp"
        alt="wattn logo"
        className="wattn-logo"
        width={"50%"}
       />
      <h2 style={{margin:"20px"}}>Admin Login</h2>

      {error && <p className="error">{error}</p>}

      <input
        type="email"
        placeholder="Email"
        value={email}
        name="email"
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <input
        type="password"
        placeholder="Password"
        name="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      <button type="submit" disabled={loading}>
        {loading ? "Logging in..." : "Login"}
      </button>
    </form>
  );
};

export default LoginForm;
