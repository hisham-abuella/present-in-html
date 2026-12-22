# Layout: case

Use it for: a case record: summary, vitals, timed course.

Goes inside `<section class="slide" data-layout="case"> ... </section>`, with `<aside class="notes">` last.

## Shortest markup

```html
<p class="label">Case</p><h2>Title</h2><div class="pt"><h3>History</h3><p>Summary</p></div>
<div class="vitals"><div class="vital" data-flag="high"><span>BP</span><b>162/94</b></div><div class="vital"><span>HR</span><b>96</b></div></div>
<ol class="course" data-build="list"><li><time>00:06</time>Event</li></ol>   <!-- summary left; 2 to 4 vitals; timed course. data-flag marks an abnormal value -->
```

## A full sample slide

```html
<section class="slide" data-layout="case">
  <p class="label">Turbine T-14</p>
  <h2>A gearbox alarm on a winter night</h2>
  <div class="pt">
    <h3>What happened</h3>
    <p>Vibration rose over six hours in a storm. The turbine stopped itself before anyone was called.</p>
    <h3>Finding</h3>
    <p>A worn bearing, caught early. Replaced at the next calm spell.</p>
  </div>
  <div class="vitals">
    <div class="vital" data-flag="high"><span>Vibration</span><b>7.8<small>mm/s</small></b></div>
    <div class="vital"><span>Oil temp</span><b>62<small>°C</small></b></div>
    <div class="vital"><span>Wind</span><b>19<small>m/s</small></b></div>
  </div>
  <ol class="course" data-build="list">
    <li><time>21:10</time>Vibration starts to climb</li>
    <li><time>02:40</time>Turbine stops itself</li>
    <li><time>07:30</time>Remote check confirms the bearing</li>
  </ol>
  <aside class="notes"><p>Case layout, built for a patient case but useful for any incident: a summary, a few readings with one flagged, and a timed course of events.</p></aside>
</section>
```

Shared extras (labels, sources, `data-footer`, builds) are in `references/manual.md` sections 2 and 5.
