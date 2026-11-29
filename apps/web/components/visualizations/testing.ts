import { screen } from "@testing-library/react";

/**
 * A visualisation's live region. The slider readouts are <output> elements, which are
 * implicitly status too; the live region is the one with the explicit role.
 */
export const liveStatus = () =>
  screen.getAllByRole("status").find((el) => el.getAttribute("role") === "status")!;
