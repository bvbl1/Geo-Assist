import type { HttpClient } from "@/shared/services";
import type { Envelope } from "@/shared/api";
import type { InterpretResult, NlInterpreter } from "../model/types";

/** `NlInterpreter` over REST: `POST /api/v1/nl/interpret`. */
export function createHttpNlInterpreter(http: HttpClient): NlInterpreter {
  return {
    async interpret(input, signal) {
      const res = await http.request<Envelope<InterpretResult>>({
        path: "/nl/interpret",
        method: "POST",
        body: input,
        signal,
      });
      return res.data;
    },
  };
}
