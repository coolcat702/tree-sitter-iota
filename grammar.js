/**
 * @file Iota grammar for tree-sitter
 * @license MIT
 *
 * This grammar mirrors the hand-written parser in the Iota compiler (src/parser.rs).
 * Iota has no separate syntax for types: a type is an ordinary expression, so there is
 * a single expression grammar. Its levels, loosest to tightest, are
 *
 *     ->   arrow / pi type                      right-associative
 *     +    sum type                             right-associative
 *     >    reverse apply   (x > f = f x)        left-associative
 *     <    forward apply   (f < x = f x)        right-associative
 *     *    pair / product type                  right-associative, may be a section
 *     ~    composition                          right-associative, may be a section
 *     f x  application                          left-associative
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const IDENT = /[a-zA-Z][a-zA-Z0-9_\-./]*/;

export default grammar({
	name: "iota",

	extras: $ => [/\s/, $.comment],

	word: $ => $.identifier,

	conflicts: $ => [
		[$.binder, $._atom],
		[$.implicit_binder, $._atom],
		[$.implicit_signature],
		[$.binding, $.type_definition],
	],

	rules: {
		source_file: $ => repeat($._item),

		_item: $ =>
			choice(
				$.module_declaration,
				$.import_declaration,
				$.export_declaration,
				$.binding,
				$.type_definition,
				$.class_definition,
				$.instance_definition,
				$.extern_declaration,
			),

		// ------------------------------------------------------------------ modules

		// `module M |=` runs to the next `;` or to the end of the file
		module_declaration: $ =>
			prec.right(
				seq(
					"module",
					field(
						"name",
						alias(
							$.identifier,
							$.module_name,
						),
					),
					"|=",
					repeat($._item),
					optional(";"),
				),
			),

		import_declaration: $ =>
			seq(
				"import",
				choice(
					// import std/str.iota
					field("file", $.file_path),
					// import * Math
					seq(
						"*",
						field(
							"module",
							alias(
								$.identifier,
								$.module_name,
							),
						),
					),
					// import Math:add   /   import Math:add as add
					seq(
						field(
							"path",
							choice(
								$.identifier,
								$.qualified_identifier,
							),
						),
						optional(
							seq(
								"as",
								field(
									"alias",
									$.identifier,
								),
							),
						),
					),
				),
			),

		export_declaration: $ =>
			seq(
				"export",
				field(
					"name",
					choice(
						$.identifier,
						$.qualified_identifier,
					),
				),
			),

		// ------------------------------------------------------------------ definitions

		// `extern "lib" "symbol" let f : T = _;` and `extern type Opaque;`
		extern_declaration: $ =>
			seq(
				"extern",
				choice(
					seq(
						"type",
						field(
							"name",
							$.qualified_identifier,
						),
						";",
					),
					seq(
						field("library", $.string),
						field("symbol", $.string),
						$.binding,
					),
				),
			),

		binding: $ =>
			seq(
				"let",
				field("name", $.identifier),
				repeat($.type_parameter),
				optional(
					seq(":", field("type", $._expression)),
				),
				optional(
					seq("=", field("value", $._expression)),
				),
				repeat($.with_clause),
				";",
			),

		// `let f : T = body & helper : U = body2 ;`
		with_clause: $ =>
			seq(
				"&",
				field("name", $.identifier),
				repeat($.type_parameter),
				optional(
					seq(":", field("type", $._expression)),
				),
				optional(
					seq("=", field("value", $._expression)),
				),
			),

		// `a`, `(a : Orderable)`, `(a : Eqable, Showable)`, `(f : Type -> Type)`, `(0 n : Nat)`
		type_parameter: $ =>
			choice(
				$.identifier,
				seq(
					"(",
					optional(field("quantity", $.integer)),
					field("name", $.identifier),
					optional(
						seq(
							":",
							commaSep1(
								$._expression,
							),
						),
					),
					")",
				),
			),

		type_definition: $ =>
			seq(
				choice("type", "let"),
				field(
					"name",
					choice(
						alias(
							$.identifier,
							$.type_name,
						),
						$.qualified_identifier,
					),
				),
				repeat($.type_parameter),
				optional(
					seq(":", field("kind", $._expression)),
				),
				"=",
				field(
					"body",
					choice($._expression, $.gadt_sum),
				),
				";",
			),

		// `Nil : Vec 0 a + Cons (a * Vec n a) : Vec (Nat:Succ n) a`
		// (at least one alternative has a result type, otherwise it is an ordinary sum)
		gadt_sum: $ =>
			choice(
				$.gadt_alternative,
				seq($.gadt_alternative, "+", $._gadt_rest),
				seq($._pipe_level, "+", $.gadt_sum),
			),

		_gadt_rest: $ =>
			choice(
				$.gadt_alternative,
				$._pipe_level,
				seq(
					choice(
						$.gadt_alternative,
						$._pipe_level,
					),
					"+",
					$._gadt_rest,
				),
			),

		gadt_alternative: $ =>
			seq(
				field("constructor", $._pipe_level),
				":",
				field("result", $._application_level),
			),

		class_definition: $ =>
			seq(
				"class",
				field("name", alias($.identifier, $.type_name)),
				repeat(field("parameter", $.identifier)),
				"|=",
				repeat($.binding),
				";",
			),

		instance_definition: $ =>
			seq(
				"instance",
				field("class", $.identifier),
				repeat($._instance_argument),
				"|=",
				repeat($.binding),
				";",
			),

		_instance_argument: $ =>
			choice(
				$.identifier,
				$.qualified_identifier,
				$.parenthesized_expression,
			),

		// ------------------------------------------------------------------ expressions

		_expression: $ =>
			choice(
				$.implicit_signature,
				$.arrow_type,
				$.pi_type,
				$.sigma_type,
				$._sum_level,
			),

		implicit_signature: $ =>
			seq(
				repeat1($.implicit_binder),
				field("result", $._expression),
			),

		implicit_binder: $ =>
			seq(
				"[",
				optional(field("quantity", $.integer)),
				field("name", $.identifier),
				":",
				field("kind", $.kind_expression),
				"]",
				"->",
			),

		kind_expression: $ =>
			choice(
				$.identifier,
				seq("(", $.kind_expression, ")"),
				prec.right(
					seq(
						$.identifier,
						"->",
						$.kind_expression,
					),
				),
			),

		arrow_type: $ =>
			seq(
				field("parameter", $._sum_level),
				"->",
				field("result", $._expression),
			),

		// `(n : Nat) -> T`, `(0 n : Nat) -> T`
		pi_type: $ =>
			seq($.binder, "->", field("result", $._expression)),

		// `(n : Nat) * T`
		sigma_type: $ =>
			seq($.binder, "*", field("result", $._expression)),

		binder: $ =>
			seq(
				"(",
				optional(field("quantity", $.integer)),
				field("name", $.identifier),
				":",
				field("type", $._expression),
				")",
			),

		_sum_level: $ => choice($.sum_type, $._pipe_level),

		sum_type: $ =>
			seq(
				field("left", $._pipe_level),
				"+",
				field("right", $._sum_level),
			),

		_pipe_level: $ => choice($.pipe_expression, $._forward_level),

		// `x > f` is `f x`
		pipe_expression: $ =>
			seq(
				field("argument", $._pipe_level),
				">",
				field("function", $._forward_level),
			),

		_forward_level: $ =>
			choice($.forward_application, $._product_level),

		// `f < x` is `f x`
		forward_application: $ =>
			seq(
				field("function", $._product_level),
				"<",
				field("argument", $._forward_level),
			),

		_product_level: $ =>
			choice($.product_expression, $._compose_level),

		// `a * b` is `pair a b`; `a *`, `* b` and a bare `*` are sections
		product_expression: $ =>
			choice(
				seq(
					field("left", $._compose_level),
					"*",
					field("right", $._product_level),
				),
				seq(field("left", $._compose_level), "*"),
				seq("*", field("right", $._product_level)),
				"*",
			),

		_compose_level: $ =>
			choice($.compose_expression, $._application_level),

		// `f ~ g` is `comp f g`; `f ~`, `~ g` and a bare `~` are sections
		compose_expression: $ =>
			choice(
				seq(
					field("left", $._application_level),
					"~",
					field("right", $._compose_level),
				),
				seq(field("left", $._application_level), "~"),
				seq("~", field("right", $._compose_level)),
				"~",
			),

		_application_level: $ => choice($.application, $._atom),

		application: $ =>
			seq(
				field("function", $._application_level),
				field("argument", $._atom),
			),

		_atom: $ =>
			choice(
				$.identifier,
				$.qualified_identifier,
				$.integer,
				$.float,
				$.character,
				$.string,
				$.nil,
				$.list,
				$.hole,
				$.parenthesized_expression,
				$.lambda,
				$.match_expression,
			),

		parenthesized_expression: $ => seq("(", $._expression, ")"),

		list: $ =>
			seq("[", commaSep1($._expression), optional(","), "]"),

		// `@x, y -> body ;`
		lambda: $ =>
			seq(
				"@",
				commaSep1(field("parameter", $.identifier)),
				"->",
				field("body", $._expression),
				";",
			),

		// `@ ? pattern, pattern -> body ? pattern -> body ;`
		match_expression: $ => seq("@", repeat1($.match_clause), ";"),

		match_clause: $ =>
			seq(
				"?",
				commaSep1(field("pattern", $._pattern)),
				"->",
				field("body", $._expression),
			),

		// ------------------------------------------------------------------ patterns

		_pattern: $ => choice($.and_pattern, $._conjunct),

		and_pattern: $ =>
			seq($._conjunct, repeat1(seq("$", $._conjunct))),

		_conjunct: $ =>
			choice(
				$.constructor_pattern,
				$.application_pattern,
				$._atom_pattern,
			),

		_atom_pattern: $ =>
			choice(
				$.identifier,
				$.hole,
				$.integer,
				$.float,
				$.character,
				$.string,
				$.nil,
				$.parenthesized_pattern,
				$.sum_pattern,
				$.product_pattern,
			),

		// `Maybe:Val x`, `List:Cons (x * xs)`, `Bool:True`
		constructor_pattern: $ =>
			prec.right(
				seq(
					field(
						"constructor",
						$.qualified_identifier,
					),
					optional(
						field("argument", $._conjunct),
					),
				),
			),

		// `Succ n`: constructors of type-level functions need no qualifier
		application_pattern: $ =>
			seq(
				field("constructor", $.identifier),
				repeat1(field("argument", $._atom_pattern)),
			),

		parenthesized_pattern: $ => seq("(", $._pattern, ")"),

		// `(+ p)` and `(p +)` match the two sides of a sum
		sum_pattern: $ =>
			choice(
				seq("(", "+", $._pattern, ")"),
				seq("(", $._pattern, "+", ")"),
			),

		// `(a * b * c)`
		product_pattern: $ =>
			seq(
				"(",
				$._pattern,
				repeat1(seq("*", $._pattern)),
				")",
			),

		// ------------------------------------------------------------------ lexical

		comment: _ => token(seq("#", /[^\n]*/)),

		identifier: _ => IDENT,

		// `Math:add`, `Utils:Math:add`; the colons must touch the names on both sides.
		// `x : T` is not a qualified name.
		qualified_identifier: $ =>
			seq(
				alias($.identifier, $.module_name),
				repeat1($.qualified_segment),
			),

		qualified_segment: _ =>
			token.immediate(/:[a-zA-Z][a-zA-Z0-9_\-./]*/),

		// `std/str.iota`: only after `import`
		file_path: _ =>
			token(prec(1, /[a-zA-Z][a-zA-Z0-9_\-./]*\.iota/)),

		integer: _ => /[-+]?[0-9]+/,

		float: _ => /[-+]?[0-9]*\.[0-9]+/,

		character: _ =>
			token(
				seq(
					"'",
					choice(
						/[^'\\]/,
						seq(
							"\\",
							choice(
								/x[0-9a-fA-F]{2}/,
								/u\{[0-9a-fA-F]+\}/,
								/./,
							),
						),
					),
					"'",
				),
			),

		string: $ =>
			seq(
				'"',
				repeat(
					choice(
						$.string_content,
						$.escape_sequence,
					),
				),
				'"',
			),

		string_content: _ => token.immediate(prec(1, /[^"\\]+/)),

		escape_sequence: _ =>
			token.immediate(
				seq(
					"\\",
					choice(
						/x[0-9a-fA-F]{2}/,
						/u\{[0-9a-fA-F]+\}/,
						/./,
					),
				),
			),

		nil: _ => "[]",

		hole: _ => "_",
	},
});

/**
 * One or more `rule`s separated by commas.
 *
 * @param {Rule} rule
 * @returns {SeqRule}
 */
function commaSep1(rule) {
	return seq(rule, repeat(seq(",", rule)));
}
