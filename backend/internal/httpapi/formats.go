package httpapi

import (
	"errors"
	"net/mail"

	"github.com/getkin/kin-openapi/openapi3"
)

// kin-openapi knows the email format but does not check it; without a
// validator a malformed address would pass the contract.
func init() {
	openapi3.DefineStringFormatValidator("email", openapi3.NewCallbackValidator(validateEmail))
}

var errNotEmail = errors.New("not an email address")

// validateEmail accepts a bare address such as anna@example.com, without a
// display name or angle brackets.
func validateEmail(value string) error {
	addr, err := mail.ParseAddress(value)
	if err != nil || addr.Address != value {
		return errNotEmail
	}
	return nil
}
