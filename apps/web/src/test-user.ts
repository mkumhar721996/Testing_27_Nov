import { act, fireEvent } from "@testing-library/react";

/** The few user actions the component tests need, built on fireEvent (no user-event dependency). */
export const userEvent = {
  setup() {
    return {
      async click(element: Element) {
        await act(async () => {
          fireEvent.click(element);
        });
      },
      async type(element: Element, text: string) {
        await act(async () => {
          fireEvent.change(element, { target: { value: text } });
        });
      },
      async clear(element: Element) {
        await act(async () => {
          fireEvent.change(element, { target: { value: "" } });
        });
      },
      async keyboard(keys: string) {
        const key = keys.replace(/[{}]/g, "");
        await act(async () => {
          fireEvent.keyDown(document.activeElement ?? document.body, { key });
        });
      },
    };
  },
};
