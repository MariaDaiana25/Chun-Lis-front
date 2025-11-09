// src/setupTests.js
import '@testing-library/jest-dom';

if (!import.meta.env) {
    import.meta.env = {};
}
import.meta.env.VITE_API_BASE_URL = "http://127.0.0.1:8000";
