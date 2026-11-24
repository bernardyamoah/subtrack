Pod::Spec.new do |s|
  s.name           = 'PaymentTexts'
  s.version        = '1.0.0'
  s.summary        = 'Payment texts handed to subtrack by an iOS Shortcut'
  s.author         = ''
  s.homepage       = 'https://subtrack.bernardyamoah.com'
  s.platforms      = { :ios => '16.0' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
