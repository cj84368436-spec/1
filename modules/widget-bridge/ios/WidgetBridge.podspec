Pod::Spec.new do |s|
  s.name           = "WidgetBridge"
  s.version        = "0.1.0"
  s.summary        = "제발좀해 위젯 스냅샷 브리지"
  s.description    = "App Group UserDefaults에 위젯 스냅샷을 쓰는 로컬 모듈"
  s.author         = "cj84368436-spec"
  s.license        = "ISC"
  s.swift_version  = "5.9"
  s.homepage       = "https://github.com/cj84368436-spec/1"
  s.platforms      = { :ios => "15.1" }
  s.source         = { :git => "https://github.com/cj84368436-spec/1.git" }
  s.static_framework = true
  s.dependency "ExpoModulesCore"
  s.source_files = "**/*.{h,m,swift}"
end
