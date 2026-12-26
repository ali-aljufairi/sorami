const { withEntitlementsPlist } = require("expo/config-plugins")

module.exports = (config) =>
  withEntitlementsPlist(config, (result) => {
    delete result.modResults["aps-environment"]
    delete result.modResults["com.apple.developer.associated-domains"]
    delete result.modResults["com.apple.developer.applesignin"]
    return result
  })
