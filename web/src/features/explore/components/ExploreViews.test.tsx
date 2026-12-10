import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FavoriteButton, RatingStars } from "./ExploreViews";

/** Presenters: rendered from props only, report intent through callbacks. */
describe("explore presenters", () => {
  it("RatingStars marks the current value and toggles it off on second click", async () => {
    const onRate = vi.fn();
    render(<RatingStars value={3} onRate={onRate} />);
    expect(screen.getByRole("radio", { name: "3 из 5" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("radio", { name: "3 из 5" }));
    expect(onRate).toHaveBeenLastCalledWith(null);
    await userEvent.click(screen.getByRole("radio", { name: "5 из 5" }));
    expect(onRate).toHaveBeenLastCalledWith(5);
  });

  it("FavoriteButton exposes pressed state and is disabled while pending", () => {
    const { rerender } = render(<FavoriteButton active onToggle={() => {}} />);
    expect(screen.getByRole("button", { name: /в избранном/i })).toHaveAttribute("aria-pressed", "true");
    rerender(<FavoriteButton active={false} pending onToggle={() => {}} />);
    expect(screen.getByRole("button", { name: /в избранное/i })).toBeDisabled();
  });
});
