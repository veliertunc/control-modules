# Automotive BOM rules

1. **ICs**: AEC-Q100, Grade 1 (−40…125 °C) preferred; Grade 2 (−40…105 °C) only for the display path. Suffix `-Q1` (TI), `-Q100` (Nexperia), `/K` or `-A125` (ST), `M`-temperature code (NXP S32K).
2. **Discretes**: AEC-Q101 (MOSFETs, BJTs, diodes, TVS). Diodes Inc parts with `Q` suffix.
3. **Passives**: AEC-Q200 only.
   * MLCC: Murata GCM / TDK CGA, X7R or C0G, voltage rating ≥ 2× working voltage on KL30 nets (100 V parts used).
   * Resistors: Vishay CRCW-e3 (HP), Panasonic ERJ-P (anti-surge), Panasonic ERA thin film 0.1 % for input dividers, Vishay TNPW for shunts.
   * Inductors: TDK CLF-D / Würth WE-XHMA; ferrites Murata BLM-D.
   * Electrolytics: Panasonic EEH-ZA hybrid polymer (AEC-Q200, 125 °C).
4. **Crystals**: AEC-Q200 (NDK NX3225GA automotive).
5. **LEDs**: AEC-Q102.
6. **Connectors**: USCAR-2 / LV214 qualified sealed headers (Molex MX150, TE AMPSEAL, Deutsch DTM), IP6K9K with the housing.
7. Tantalum capacitors and 0201 parts are not allowed. Prefer 0603 and larger on vibration-exposed boards (ISO 16750-3).
8. Every part needs a PPAP-capable source and an expected lifetime ≥ 10 years (check longevity programmes: NXP 15-year, TI automotive).
