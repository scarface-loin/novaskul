import { describe, expect, it } from "vitest";
import { whatsappUrl } from "../src/lib/whatsapp";

describe("whatsappUrl", () => {
  it("ne garde que les chiffres du numéro et encode le message", () => {
    expect(whatsappUrl("+237 600 000 000", "Bonjour é")).toBe(
      "https://wa.me/237600000000?text=Bonjour%20%C3%A9",
    );
  });

  it("encode les caractères réservés du message", () => {
    expect(whatsappUrl("237600000000", "a&b=c?d")).toBe(
      "https://wa.me/237600000000?text=a%26b%3Dc%3Fd",
    );
  });
});
