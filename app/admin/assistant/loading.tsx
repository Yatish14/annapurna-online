import { Sk, SkLines } from "@/components/admin/Skeleton";

/**
 * While Annapurna Assist (a new chat, or a saved one: /admin/assistant/<id>) loads: the chat list on the left, the
 * header, a few messages and the message box, from the chat's own classes (components/assistant/Assistant.tsx), so
 * phones get the same full-screen chat
 */
export default function Loading() {
  return (
    <div className="as-page sk-page" aria-busy="true">
      <aside className="as-history" aria-hidden="true">
        <div className="as-history-brand">
          <Sk w={42} h={42} />
          <Sk w={130} />
        </div>
        <Sk w="100%" h={42} round />
        <Sk w="100%" h={40} round />
        <div className="as-history-list">
          {[70, 85, 60, 78, 66, 74].map((w, i) => (
            <Sk key={i} w={`${w}%`} h={14} block className="sk-histitem" />
          ))}
        </div>
      </aside>
      <section className="as-main">
        <header className="as-head" aria-hidden="true">
          <Sk w={42} h={42} />
          <div className="as-head-text">
            <Sk w={160} />
            <span className="as-head-sub">
              <Sk w={110} />
            </span>
          </div>
        </header>
        <div className="as-chatbody">
          <div className="as-scroll">
            <div className="as-thread" aria-hidden="true">
              <div className="as-msg is-user">
                <div className="as-bubble sk-bubble">
                  <Sk w={220} />
                </div>
              </div>
              <div className="as-msg is-assistant">
                <Sk w={32} h={32} className="as-avatar" />
                <div className="as-msg-body sk-msgbody">
                  <SkLines n={3} last="55%" />
                </div>
              </div>
              <div className="as-msg is-user">
                <div className="as-bubble sk-bubble">
                  <Sk w={160} />
                </div>
              </div>
              <div className="as-msg is-assistant">
                <Sk w={32} h={32} className="as-avatar" />
                <div className="as-msg-body sk-msgbody">
                  <SkLines n={2} last="40%" />
                </div>
              </div>
            </div>
          </div>
          <div className="as-composer" aria-hidden="true">
            <div className="as-inputbox">
              <Sk w="45%" />
              <div className="sk-inputbar">
                <Sk w={36} h={36} round />
              </div>
            </div>
          </div>
        </div>
      </section>
      <span className="sr-only" role="status">
        Loading Annapurna Assist
      </span>
    </div>
  );
}
