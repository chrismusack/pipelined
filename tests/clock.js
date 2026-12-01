(function(){ const RD = Date, T0 = new RD('2026-11-15T10:00:00-06:00').getTime(), s0 = RD.now();
  class FD extends RD { constructor(...a){ if(a.length) super(...a); else super(T0 + (RD.now() - s0)); } static now(){ return T0 + (RD.now() - s0); } }
  window.Date = FD; })();
