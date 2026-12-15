import { useEffect } from "react";
import { useAppSelector } from "@/shared/model/hooks";
import { useMediaQuery } from "@/shared/hooks";
import { selectTheme } from "../model/settings-slice";

/** Reflects the theme preference on <html class="dark">. */
export function useApplyTheme() {
  const theme = useAppSelector(selectTheme);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const dark = theme === "dark" || (theme === "system" && systemDark);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);
}
