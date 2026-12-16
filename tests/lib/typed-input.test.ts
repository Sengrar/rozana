/** What people type: rates and mobile numbers. A wrong reading costs money. */
import { describe, expect, it } from "vitest";

import { checkPassword, loginLabel, loginName } from "@/lib/auth/logins";
import { customerMatches } from "@/lib/customers";
import { formatPhone, tidyPhone } from "@/lib/phones";
import { parseRate, rateText } from "@/lib/rates";
import { tidyText } from "@/lib/text";
import { isEmail } from "@/lib/validation";

describe("a typed rate", () => {
  it.each([
    ["52", 5200],
    ["52.5", 5250],
    ["52.50", 5250],
    ["52.05", 5205],
    ["52.", 5200],
    ["0.5", 50],
    [".50", 50],
    [" ₹ 52 ", 5200],
    ["1,250", 125_000],
    ["1,25,000.75", 12_500_075],
    ["125,000", 12_500_000],
    ["०५२.५०", 5250],
    ["10,00,000", 100_000_000],
  ])("%s is %i paise", (typed, paise) => {
    expect(parseRate(typed)).toBe(paise);
  });

  it("left empty means no rate", () => {
    expect(parseRate("")).toBeNull();
    expect(parseRate("  ")).toBeNull();
  });

  it.each([
    "52,50", // ₹52.50 or ₹5,250?
    "1,25",
    "1,2500",
    "52.505",
    "5 2.5.0",
    "-52",
    "0",
    "0.00",
    ".",
    "₹.",
    "abc",
    "52 per kg",
    "1e3",
    "10,00,000.01",
    "99999999999999999999",
  ])("%s is refused, not guessed", (typed) => {
    expect(parseRate(typed)).toBe("invalid");
  });

  it("is shown again the way it was saved", () => {
    expect(rateText(null)).toBe("");
    expect(rateText(5200)).toBe("52");
    expect(rateText(5250)).toBe("52.50");
    expect(rateText(5205)).toBe("52.05");
    expect(rateText(50)).toBe("0.50");
    for (const paise of [1, 99, 100, 5205, 12_500_075, 100_000_000]) {
      expect(parseRate(rateText(paise))).toBe(paise);
    }
  });
});

describe("a typed mobile number", () => {
  it.each([
    "9876543210",
    "98765 43210",
    "+91 98765-43210",
    "+919876543210",
    "0091 98765 43210",
    "091-98765-43210",
    "098765 43210",
    "९८७६५ ४३२१०",
    "\u202a+91 98765 43210\u202c", // copied from phone contacts
  ])("%s is stored as 10 digits", (typed) => {
    expect(tidyPhone(typed)).toBe("9876543210");
  });

  it("may itself start with 91", () => {
    expect(tidyPhone("9198765432")).toBe("9198765432");
    expect(tidyPhone("09198765432")).toBe("9198765432");
    expect(tidyPhone("+91 91987 65432")).toBe("9198765432");
  });

  it("may be left empty", () => {
    expect(tidyPhone("")).toBe("");
    expect(tidyPhone("  ")).toBe("");
  });

  it.each([
    "98765",
    "98765432101",
    "5876543210",
    "011-23456789",
    "Ramesh",
    "9876543210, 9812345678",
  ])("%s is refused", (typed) => {
    expect(tidyPhone(typed)).toBeNull();
  });

  it("is shown in two halves", () => {
    expect(formatPhone("9876543210")).toBe("98765 43210");
  });
});

describe("logging in", () => {
  it.each(["9876543210", "+91 98765 43210", "098765-43210", " ९८७६५४३२१० "])(
    "%s is the mobile login",
    (typed) => {
      expect(loginName(typed)).toBe("9876543210@mobile.invalid");
    },
  );

  it("anything else is taken as an email", () => {
    expect(loginName(" Owner@Shop.in ")).toBe("owner@shop.in");
    expect(loginName("9876543210@gmail.com")).toBe("9876543210@gmail.com");
    expect(loginName("12345")).toBe("12345");
  });

  it("shows people the login they know", () => {
    expect(loginLabel("9876543210@mobile.invalid")).toBe("98765 43210");
    expect(loginLabel("owner@shop.in")).toBe("owner@shop.in");
    expect(loginLabel(null)).toBe("");
  });
});

describe("an email", () => {
  it.each(["owner@shop.in", "seema.k+dairy@mail.example.com"])(
    "%s can be one",
    (typed) => {
      expect(isEmail(typed)).toBe(true);
    },
  );

  it.each([
    "owner",
    "owner@shop",
    "ow ner@shop.in",
    "a@b@c.in",
    "9876543210@mobile.invalid", // what a login with a number looks like
    `${"x".repeat(250)}@shop.in`,
  ])("%s cannot", (typed) => {
    expect(isEmail(typed)).toBe(false);
  });
});

describe("a new password", () => {
  const raju = "9876543210@mobile.invalid";

  it.each(["doodh wala 7", "Bread@2026", "मेरी दुकान 12", "73519284"])(
    "%s will do",
    (password) => {
      expect(checkPassword(password, raju)).toBeNull();
    },
  );

  it.each([
    "",
    "short 7",
    "x".repeat(73),
    "प".repeat(25),
    "11111111",
    "        ",
    "12345678",
    "1234 5678 90",
    "87654321",
    "password1",
    "9876543210",
    "98765 43210",
  ])("“%s” is refused", (password) => {
    expect(checkPassword(password, raju)).not.toBeNull();
  });

  it("may not be the name in the email", () => {
    expect(checkPassword("sharma.bakery", "sharma.bakery@x.in")).not.toBeNull();
    expect(checkPassword("sharma.bakery 9", "sharma.bakery@x.in")).toBeNull();
  });
});

describe("searching for a customer", () => {
  const verma = {
    name: "Verma General Store",
    address: "Gali 4, Gandhi Chowk",
    phone: "9812345678",
  };

  it.each([
    "",
    "verma",
    "GENERAL  store",
    "gandhi",
    "Gali 4",
    "98123",
    "45678",
    "98123 45678",
    "+91 98123 45678", // copied from the call log
    "+91 981",
    "०९८१२३४५६७८",
  ])("“%s” finds them", (typed) => {
    expect(customerMatches(verma, typed)).toBe(true);
  });

  it.each(["sharma", "98124", "Verma 2", "+", "Ramesh 8"])(
    "“%s” does not",
    (typed) => {
      expect(customerMatches(verma, typed)).toBe(false);
    },
  );

  it("finds people without a number or an address by name only", () => {
    const ramesh = { name: "रमेश", address: null, phone: null };
    expect(customerMatches(ramesh, "रमे")).toBe(true);
    expect(customerMatches(ramesh, "9")).toBe(false);
    expect(customerMatches(ramesh, "null")).toBe(false);
  });
});

describe("a typed name", () => {
  it("is stored the same way however it was typed", () => {
    expect(tidyText("  Sharma   Store\n")).toBe("Sharma Store");
    // ज़ typed as one character, and as ज plus a dot.
    expect(tidyText("\u095bरा")).toBe(tidyText("\u091c\u093cरा"));
  });
});
