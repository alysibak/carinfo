/** A model's years to avoid: "/models/toyota/rav4" → "/years-to-avoid/toyota/rav4". */
export function avoidPageOf(modelPath: string): string {
  return modelPath.replace(/^\/models\//, '/years-to-avoid/');
}
