// Declaration text of the complex multiplication graph (ADR 0066): the bare names of the two range pucks (the symbols |w| and arg w are typeset next to
// them), the two switch pucks (at most 16 characters), the legend of what the board draws and the prediction status that names the puck.
// `en` must have exactly `sl`'s keys.
const sl = {
    "complex_mult_modulus_name": "Modul",
    "complex_mult_argument_name": "Argument",
    "complex_mult_puck_product": "Zmnožek",
    "complex_mult_puck_arcs": "Loki",
    "complex_mult_key_z": "Število z (krog)",
    "complex_mult_key_w": "Število w (kvadrat)",
    "complex_mult_key_product": "Zmnožek zw (romb)",
    "complex_mult_key_arcs": "Loki argumentov",
    "complex_mult_status_predict_puck": "Zmnožek je skrit. Napovej, kje leži zw (kaj se zgodi z modulom in argumentom); šele nato vklopi krmilnik Zmnožek.",
} as const;

export const complexMultiplication = {
    sl,
    en: {
        "complex_mult_modulus_name": "Modulus",
        "complex_mult_argument_name": "Argument",
        "complex_mult_puck_product": "Product",
        "complex_mult_puck_arcs": "Arcs",
        "complex_mult_key_z": "Number z (circle)",
        "complex_mult_key_w": "Number w (square)",
        "complex_mult_key_product": "Product zw (diamond)",
        "complex_mult_key_arcs": "Argument arcs",
        "complex_mult_status_predict_puck": "The product is hidden. Predict where zw lies (what happens to the modulus and the argument); only then turn on the control Product.",
    } satisfies Record<keyof typeof sl, string>,
};
