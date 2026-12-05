import WidgetKit
import SwiftUI

private let suite = "group.app.deadline.guide"

struct JebalSnapshot: Codable {
  var dueToday: Int
  var debtMinutes: Int
  var line: String
  var link: String
  var nearestTitle: String?
  var nearestMinutes: Int?
  var runawayName: String?
  var runawayMission: String?
}

struct JebalEntry: TimelineEntry {
  let date: Date
  let snapshot: JebalSnapshot
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> JebalEntry {
    JebalEntry(date: Date(), snapshot: JebalSnapshot(
      dueToday: 1, debtMinutes: 15, line: "오늘 안 하면 내일의 네가 운다.",
      link: "jebaljomhae://home", nearestTitle: "서론 쓰기", nearestMinutes: 42,
      runawayName: nil, runawayMission: nil))
  }

  func getSnapshot(in context: Context, completion: @escaping (JebalEntry) -> Void) {
    completion(JebalEntry(date: Date(), snapshot: load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<JebalEntry>) -> Void) {
    let entry = JebalEntry(date: Date(), snapshot: load())
    // 분 단위 카운트다운을 약속하지 않는다 — iOS가 갱신 시각을 조절한다.
    completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(1800))))
  }

  private func load() -> JebalSnapshot {
    guard
      let raw = UserDefaults(suiteName: suite)?.string(forKey: "widget"),
      let data = raw.data(using: .utf8),
      let parsed = try? JSONDecoder().decode(RawSnapshot.self, from: data)
    else {
      return JebalSnapshot(dueToday: 0, debtMinutes: 0, line: "오늘은 아직 조용해요.",
                           link: "jebaljomhae://home", nearestTitle: nil,
                           nearestMinutes: nil, runawayName: nil, runawayMission: nil)
    }
    return JebalSnapshot(
      dueToday: parsed.dueToday,
      debtMinutes: parsed.debtMinutes,
      line: parsed.line,
      link: parsed.link,
      nearestTitle: parsed.nearest?.title,
      nearestMinutes: parsed.nearest?.minutesLeft,
      runawayName: parsed.runaway?.name,
      runawayMission: parsed.runaway?.mission)
  }
}

private struct RawSnapshot: Codable {
  struct Nearest: Codable { var title: String; var minutesLeft: Int }
  struct Runaway: Codable { var name: String; var mission: String }
  var dueToday: Int
  var debtMinutes: Int
  var line: String
  var link: String
  var nearest: Nearest?
  var runaway: Runaway?
}

struct JebalWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: JebalEntry

  var debtText: String {
    entry.snapshot.debtMinutes > 0 ? " · 딴짓 빚 \(entry.snapshot.debtMinutes)분" : ""
  }

  private var backgroundColor: Color { Color(red: 0.13, green: 0.19, blue: 0.18) }

  @ViewBuilder var body: some View {
    if #available(iOSApplicationExtension 17.0, *) {
      content.containerBackground(for: .widget) { backgroundColor }
    } else {
      content.background(backgroundColor)
    }
  }

  private var content: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("제발좀해").font(.caption2).foregroundColor(Color(red: 0.61, green: 0.75, blue: 0.68))
      if let name = entry.snapshot.runawayName {
        Text("\(name) 가출 중").font(.headline)
        if family != .systemSmall, let mission = entry.snapshot.runawayMission {
          Text("복귀 미션: \(mission)").font(.caption)
        }
      } else {
        Text("오늘 마감 \(entry.snapshot.dueToday)건\(debtText)").font(.headline)
        if family != .systemSmall, let title = entry.snapshot.nearestTitle {
          Text("\(title) · \(entry.snapshot.nearestMinutes ?? 0)분 남음").font(.caption)
          Text(entry.snapshot.line).font(.caption2).foregroundColor(.secondary)
        }
      }
    }
    .widgetURL(URL(string: entry.snapshot.link))

  }
}

@main
struct JebalWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "JebalWidget", provider: Provider()) { entry in
      JebalWidgetView(entry: entry)
    }
    .configurationDisplayName("수치심 위젯")
    .description("오늘 마감과 딴짓 빚을 홈 화면에서 봅니다.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
