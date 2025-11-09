import { afterEach ,vi} from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// mocks seguros para imágenes estáticas
vi.mock("../assets/portada.jpg", () => ({ default: "portada.jpg" }), { virtual: true });
vi.mock("../assets/papelsangre.jpg", () => ({ default: "papelsangre.jpg" }), { virtual: true });
