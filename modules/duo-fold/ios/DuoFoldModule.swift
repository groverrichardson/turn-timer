import ExpoModulesCore
import UIKit

public class DuoFoldModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DuoFold")

    View(DuoFoldView.self) {
      Events("onFoldChange")
    }
  }
}

/// Invisible full-window view. Reports the hinge status, and where the fold crosses this view.
/// On devices without a hinge it reports nothing.
public class DuoFoldView: ExpoView {
  let onFoldChange = EventDispatcher()
  private var status = "none"
  private var lastReport = ""

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    if #available(iOS 27.1, *) {
      addInteraction(UIHingeInteraction { [weak self] _, update in
        guard let self else { return }
        switch update.hinge?.status {
        case .closed: self.status = "closed"
        case .partiallyOpen: self.status = "partiallyOpen"
        case .fullyOpen: self.status = "fullyOpen"
        default: self.status = "none"
        }
        self.report()
        // The fold area can settle one layout pass after the status changes.
        self.setNeedsLayout()
      })
    }
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    report()
  }

  private func report() {
    guard #available(iOS 27.1, *), window != nil else { return }
    let fold = reservedRegions(kind: .division, options: .includeInactive)
      .map { $0.frame }
      .first { !$0.isNull && $0.intersects(bounds) }
    var payload: [String: Any] = ["status": status]
    if let fold {
      payload["x"] = Double(fold.origin.x)
      payload["y"] = Double(fold.origin.y)
      payload["width"] = Double(fold.width)
      payload["height"] = Double(fold.height)
    }
    let key = "\(status) \(String(describing: fold)) \(bounds.size)"
    guard key != lastReport else { return }
    lastReport = key
    DispatchQueue.main.async { [weak self] in
      self?.onFoldChange(payload)
    }
  }
}
