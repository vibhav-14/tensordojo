import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "./dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

describe("Dialog", () => {
  function renderDialog() {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Reset code</Button>
        </DialogTrigger>
        <DialogContent title="Reset your code?" description="This cannot be undone.">
          <DialogClose asChild>
            <Button>Cancel</Button>
          </DialogClose>
        </DialogContent>
      </Dialog>,
    );
  }

  it("opens from the keyboard, moves focus inside, and Escape returns focus to the trigger", async () => {
    const user = userEvent.setup();
    renderDialog();
    const trigger = screen.getByRole("button", { name: "Reset code" });

    trigger.focus();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Reset your code?" });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("keeps Tab focus trapped inside the open dialog", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Reset code" }));
    const dialog = screen.getByRole("dialog");
    for (let i = 0; i < 4; i++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });
});

describe("Tabs", () => {
  it("moves between tabs with the arrow keys and shows the matching panel", async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="statement">
        <TabsList aria-label="Problem">
          <TabsTrigger value="statement">Statement</TabsTrigger>
          <TabsTrigger value="submissions">Submissions</TabsTrigger>
        </TabsList>
        <TabsContent value="statement">Statement body</TabsContent>
        <TabsContent value="submissions">Submissions body</TabsContent>
      </Tabs>,
    );

    await user.click(screen.getByRole("tab", { name: "Statement" }));
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Submissions" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Submissions" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Submissions body");
  });
});
