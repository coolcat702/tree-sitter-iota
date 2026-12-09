; scopes
[
  (binding)
  (with_clause)
  (lambda)
  (match_clause)
] @local.scope

; definitions
(binding name: (identifier) @local.definition.function)
(with_clause name: (identifier) @local.definition.function)
(lambda parameter: (identifier) @local.definition.parameter)
(type_parameter name: (identifier) @local.definition.parameter)
(type_parameter . (identifier) @local.definition.parameter)
(match_clause pattern: (identifier) @local.definition.var)
(constructor_pattern argument: (identifier) @local.definition.var)
(product_pattern (identifier) @local.definition.var)
(parenthesized_pattern (identifier) @local.definition.var)

; references
(identifier) @local.reference
