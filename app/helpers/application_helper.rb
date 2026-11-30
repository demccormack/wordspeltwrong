module ApplicationHelper
  # Model constants generated from app/javascript/lib/flatness.js by
  # script/generate_brand_assets.mjs.
  def flatness_constant(name)
    @@flatness_constants ||= JSON.parse(Rails.root.join("config/flatness_constants.json").read)
    @@flatness_constants.fetch(name.to_s)
  end
end
