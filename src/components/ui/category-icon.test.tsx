// CategoryIcon con una clave que no conoce (revisión del PR 216): cae en «Otra» en vez de lanzar una excepción.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryIcon, categoryLook, type Category } from "./category-icon";

describe("CategoryIcon", () => {
  it("pinta una categoría conocida con su tinte", () => {
    const { container } = render(<CategoryIcon kind="category" category="delivery" />);
    expect(container.querySelector("[data-category-chip]")!.className).toContain("bg-category-delivery-bg");
  });

  it("con una clave desconocida cae en «Otra» y no lanza", () => {
    const { container } = render(<CategoryIcon kind="category" category={"pets" as Category} />);
    const chip = container.querySelector("[data-category-chip]")!;
    expect(chip.className).toContain("bg-category-other-bg");
    expect(chip.querySelector("svg")).not.toBeNull();
  });

  it("no toma claves heredadas del objeto como categorías", () => {
    expect(categoryLook("toString")).toBe(categoryLook("other"));
    expect(categoryLook("constructor")).toBe(categoryLook("other"));
  });
});
