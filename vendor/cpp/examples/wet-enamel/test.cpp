// Exercise the material through the same visibility and sampling path as the shot.
#include "lamp.hpp"
#include <cstdio>
#include <cstdlib>

namespace {
void check(bool passed, const char* reason) {
    if (!passed) {
        std::fprintf(stderr, "%s\n", reason);
        std::exit(1);
    }
}

bool same(enamel::Finish a, enamel::Finish b) {
    auto near=[](double x, double y) { return std::abs(x-y)<1e-9; };
    return near(a.primer,b.primer) && near(a.metal,b.metal)
        && near(a.dx,b.dx) && near(a.dy,b.dy)
        && near(a.bead,b.bead) && near(a.grain,b.grain);
}
} // namespace

int main() {
    const lamp::Iris shut(0), wide(.789);
    check(shut.visible({.03,.04}) && !wide.visible({.03,.04}),
          "The iris must uncover the lamp.");

    const auto& first=shut.blades[1];
    constexpr enamel::Point scratch{.54,-.206}, drop{.503,-.173};
    check(first.surface(first.world(scratch)).metal>.95, "Missing exposed steel.");
    check(first.surface(first.world(drop)).bead>.95, "Missing water bead.");

    for (auto uv : {scratch, drop}) {
        auto start=first.world(uv);
        auto expected=first.surface(start);
        for (double angle : {.10,.26,.41,.55}) {
            lamp::Iris moving(angle);
            auto p=moving.blades[1].world(uv);
            auto hit=moving.visible(p);
            check(std::hypot(p.x-start.x,p.y-start.y)>.04, "The blade has not moved.");
            check(hit && hit->id==1 && std::hypot(p.x,p.y)<.949, "Mark is hidden.");
            check(same(hit->surface(p),expected), "Surface slipped during the turn.");
        }
    }
    for (const auto& a : shut.blades)
        for (const auto& b : shut.blades)
            if (a.id<b.id)
                check(!same(a.surface(a.world(drop)),b.surface(b.world(drop))),
                      "Two blades share the same wear pattern.");
    std::puts("OK: the iris opens, both marks travel with the blade and each finish differs.");
}
