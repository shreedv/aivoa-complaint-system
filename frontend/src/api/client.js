import axios from "axios";

const api = axios.create({
  baseURL: "/", // proxied to http://localhost:8000 by Vite in dev
});

export default api;
