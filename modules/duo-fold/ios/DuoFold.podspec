Pod::Spec.new do |s|
  s.name           = 'DuoFold'
  s.version        = '1.0.0'
  s.summary        = 'Reports the iPhone Duo hinge posture and fold area to JavaScript'
  s.homepage       = 'https://docs.expo.dev/modules/overview/'
  s.license        = 'PolyForm-Noncommercial-1.0.0'
  s.author         = 'Grover Richardson'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.{h,m,mm,swift}'
end
