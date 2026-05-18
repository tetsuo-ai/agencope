import "@testing-library/jest-dom/vitest";

Element.prototype.scrollIntoView ??= function scrollIntoView() {
  return undefined;
};
