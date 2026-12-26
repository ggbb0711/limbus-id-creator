import React, { ReactElement } from "react";

const KEEP_VISITOR_LOCATION = `(function () {
  var tag = window.$MMT = window.$MMT || {};
  var current = tag.configuration;
  Object.defineProperty(tag, "configuration", {
    configurable: true,
    enumerable: true,
    get: function () { return current; },
    set: function (next) {
      var known = current && current.user_geos;
      if (next && typeof next.user_geos === "string" && known && typeof known === "object") next.user_geos = known;
      current = next;
    }
  });
})()`

export default function MonumetricScript(): ReactElement {
    return <>
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: KEEP_VISITOR_LOCATION }}/>
        <script async type="text/javascript" src="//monu.delivery/site/0/f/fd18d4-be8d-4fee-b977-3be2cc7a59b9.js" data-cfasync="false"></script>
    </>
}
