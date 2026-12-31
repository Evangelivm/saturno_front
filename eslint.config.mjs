import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Fechas y horas: todo pasa por lib/dates.ts. Estos métodos dependen de la zona horaria del
  // dispositivo de quien mira la página y corrían las fechas un día.
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["lib/dates.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        ...[
          "toLocaleString",
          "toLocaleDateString",
          "toLocaleTimeString",
          "getDate",
          "getDay",
          "getFullYear",
          "getHours",
          "getMinutes",
          "getMonth",
          "getSeconds",
          "getMilliseconds",
          "setDate",
          "setHours",
          "setMonth",
          "setFullYear",
          "setMinutes",
          "setSeconds",
        ].map((property) => ({
          property,
          message: "Depende de la zona horaria del dispositivo. Usa lib/dates.ts (formatInstant, formatDateOnly, todayInLima...).",
        })),
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length>=2]",
          message: "new Date(año, mes, día) usa la zona horaria del dispositivo. Usa dateOnlyToDate() de lib/dates.ts.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
