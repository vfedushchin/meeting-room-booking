import { render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { App } from "./App";
it("identifies the meeting room", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: "Boardroom A" })).toBeVisible();
});
