; ---------------------------------------------------------------- comments & literals
(comment) @comment

(string) @string
(string_content) @string
(escape_sequence) @string.escape
(character) @character
(integer) @number
(float) @number.float
(nil) @constant.builtin
(hole) @variable.builtin

(file_path) @string.special.path

; ---------------------------------------------------------------- keywords
["let" "type" "class" "instance"] @keyword
["module" "import" "export" "as"] @keyword.import
"&" @keyword

(lambda "@" @keyword.function)
(match_expression "@" @keyword.conditional)
(match_clause "?" @keyword.conditional)

; ---------------------------------------------------------------- operators & punctuation
["->" "+" "*" "~" "<" ">" "=" "|="] @operator
[";" "," ":"] @punctuation.delimiter
["(" ")" "[" "]"] @punctuation.bracket

; ---------------------------------------------------------------- names
; capitalized names are types, classes and kinds; the compiler's own types are builtin
((identifier) @type.builtin
  (#match? @type.builtin "^(Int|Float|Char|Unit|Type)$"))

((identifier) @type
  (#match? @type "^[A-Z]")
  (#not-match? @type "^(Int|Float|Char|Unit|Type)$"))

; `Module:name`: every segment but the last names a module
(qualified_identifier (module_name) @module)
(qualified_identifier (qualified_segment) @module . (qualified_segment))

; the last segment is a constructor if capitalized
(qualified_identifier (qualified_segment) @constructor .
  (#match? @constructor "^:[A-Z]"))

; definitions
(module_declaration name: (module_name) @module)
(import_declaration module: (module_name) @module)
(binding name: (identifier) @function)
(with_clause name: (identifier) @function)
(type_definition name: (type_name) @type.definition)
(class_definition name: (type_name) @type.definition)
(class_definition parameter: (identifier) @variable.parameter)

; parameters
(lambda parameter: (identifier) @variable.parameter)
(type_parameter name: (identifier) @variable.parameter)
(type_parameter . (identifier) @variable.parameter)
(binder name: (identifier) @variable.parameter)
(binder quantity: (integer) @keyword.modifier)
(type_parameter quantity: (integer) @keyword.modifier)

; calls: the head of an application
(application function: (identifier) @function.call
  (#not-match? @function.call "^[A-Z]"))
(application function: (qualified_identifier (qualified_segment) @function.call .)
  (#match? @function.call "^:[a-z]"))

; imports
(import_declaration alias: (identifier) @function)

; patterns
(constructor_pattern argument: (identifier) @variable.parameter)
(application_pattern constructor: (identifier) @constructor)
(application_pattern argument: (identifier) @variable.parameter)
(match_clause pattern: (identifier) @variable.parameter)
(parenthesized_pattern (identifier) @variable.parameter)
(sum_pattern (identifier) @variable.parameter)
(product_pattern (identifier) @variable.parameter)
