<?php

namespace Tests\Unit;

use App\Support\TargetMath;
use PHPUnit\Framework\TestCase;

class TargetMathTest extends TestCase
{
    public function test_even_split_always_adds_up_to_the_total(): void
    {
        $split = TargetMath::evenSplit(360000, 12);

        $this->assertCount(12, $split);
        $this->assertSame(360000, array_sum($split));
        $this->assertSame([30000], array_values(array_unique($split)));
    }

    public function test_leftover_rupees_go_to_the_earliest_parts(): void
    {
        $this->assertSame([34, 33, 33], TargetMath::evenSplit(100, 3));
    }

    public function test_rebalance_keeps_fixed_months_and_shares_the_rest(): void
    {
        $targets = array_fill(1, 12, 20000);
        $targets[4] = 35000;
        $targets[12] = 45000;

        $result = TargetMath::rebalance(240000, $targets, [4 => true, 12 => true]);

        $this->assertTrue($result['ok']);
        $this->assertSame(35000, $result['targets'][4]);
        $this->assertSame(45000, $result['targets'][12]);
        $this->assertSame(240000, array_sum($result['targets']));
        $this->assertSame(16000, $result['targets'][1]);
    }

    public function test_rebalance_fails_when_every_month_is_fixed(): void
    {
        $result = TargetMath::rebalance(240000, array_fill(1, 12, 20000), array_fill(1, 12, true));

        $this->assertFalse($result['ok']);
    }

    public function test_rebalance_fails_when_fixed_months_exceed_the_goal(): void
    {
        $targets = array_fill(1, 12, 1000);
        $targets[1] = 80000;
        $targets[2] = 80000;

        $result = TargetMath::rebalance(100000, $targets, [1 => true, 2 => true]);

        $this->assertFalse($result['ok']);
        $this->assertStringContainsString('exceed the annual goal', $result['message']);
    }

    public function test_cell_labels_match_the_web_contract(): void
    {
        $current = TargetMath::cell(1, 30000, 16000, 'current');
        $this->assertSame('Remaining 14,000 / 30,000', $current['label']);
        $this->assertSame(53, $current['pct']);

        $missed = TargetMath::cell(1, 30000, 10000, 'past');
        $this->assertSame('Missed by 20,000 / 30,000', $missed['label']);

        $over = TargetMath::cell(1, 30000, 40000, 'current');
        $this->assertSame('Target exceeded by 10,000', $over['label']);
        $this->assertSame(100, $over['pct']);
    }
}
