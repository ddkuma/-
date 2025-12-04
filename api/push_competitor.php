<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

$database = new Database();
$db = $database->getConnection();

// 检查是否为统计请求
$statistics = $_GET['statistics'] ?? null;
if ($statistics === '1') {
    try {
        // 获取总体统计信息
        $competitorQuery = "SELECT COUNT(*) as total_competitors FROM competitors";
        $competitorStmt = $db->prepare($competitorQuery);
        $competitorStmt->execute();
        $totalCompetitors = $competitorStmt->fetch(PDO::FETCH_ASSOC)['total_competitors'];
        
        $completedQuery = "SELECT COUNT(*) as completed_count FROM competitors WHERE status = 'completed'";
        $completedStmt = $db->prepare($completedQuery);
        $completedStmt->execute();
        $completedCount = $completedStmt->fetch(PDO::FETCH_ASSOC)['completed_count'];
        
        $completionRate = $totalCompetitors > 0 ? round(($completedCount / $totalCompetitors) * 100, 1) : 0;
        
        // 获取评委统计
        $judgeQuery = "SELECT COUNT(*) as judge_count FROM judges";
        $judgeStmt = $db->prepare($judgeQuery);
        $judgeStmt->execute();
        $judgeCount = $judgeStmt->fetch(PDO::FETCH_ASSOC)['judge_count'];
        
        // 获取每个评委的评分次数
        $judgeStatsQuery = "SELECT j.judge_name, COUNT(s.id) as score_count 
                            FROM judges j 
                            LEFT JOIN scores s ON j.id = s.judge_id 
                            GROUP BY j.id, j.judge_name 
                            ORDER BY j.id";
        $judgeStatsStmt = $db->prepare($judgeStatsQuery);
        $judgeStatsStmt->execute();
        $judgeStats = $judgeStatsStmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 获取所有已完成选手的分数分布
        $scoreDistributionQuery = "SELECT c.id, c.competitor_number, c.status, 
                                  (SELECT AVG(score) FROM scores s WHERE s.competitor_id = c.id) as average_score
                                  FROM competitors c 
                                  WHERE c.status = 'completed' 
                                  ORDER BY c.id";
        $scoreDistributionStmt = $db->prepare($scoreDistributionQuery);
        $scoreDistributionStmt->execute();
        $scoreDistribution = $scoreDistributionStmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 计算每个已完成选手的平均分（去除最高分和最低分）
        foreach ($scoreDistribution as &$item) {
            $scoresQuery = "SELECT score FROM scores WHERE competitor_id = :competitor_id";
            $scoresStmt = $db->prepare($scoresQuery);
            $scoresStmt->bindParam(':competitor_id', $item['id']);
            $scoresStmt->execute();
            $scores = $scoresStmt->fetchAll(PDO::FETCH_COLUMN);
            
            if (count($scores) >= 3) {
                sort($scores);
                $middleScores = array_slice($scores, 1, -1);
                $item['average_score'] = round(array_sum($middleScores) / count($middleScores), 2);
            }
        }
        
        echo json_encode(array(
            "success" => true,
            "total_competitors" => $totalCompetitors,
            "completed_count" => $completedCount,
            "completion_rate" => $completionRate,
            "judge_count" => $judgeCount,
            "judge_stats" => $judgeStats,
            "score_distribution" => $scoreDistribution
        ));
        
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "服务器错误: " . $e->getMessage()
        ));
    }
    exit;
}

// 检查是否为CSV导出请求
$csv_export = $_GET['csv_export'] ?? null;

if ($csv_export === '1') {
    try {
        // 设置响应头为CSV格式
        header("Content-Type: text/csv; charset=UTF-8");
        header("Content-Disposition: attachment; filename=\"选手评分汇总_" . date('Y-m-d_H-i-s') . ".csv\"");
        
        // 获取所有评委信息
        $judgesQuery = "SELECT id, judge_name FROM judges ORDER BY id";
        $judgesStmt = $db->prepare($judgesQuery);
        $judgesStmt->execute();
        $judges = $judgesStmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 获取所有选手信息
        $competitorsQuery = "SELECT id, competitor_number FROM competitors ORDER BY id";
        $competitorsStmt = $db->prepare($competitorsQuery);
        $competitorsStmt->execute();
        $competitors = $competitorsStmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 获取所有评分数据
        $scoresQuery = "SELECT competitor_id, judge_id, score FROM scores";
        $scoresStmt = $db->prepare($scoresQuery);
        $scoresStmt->execute();
        $allScores = $scoresStmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 构建评分数据映射：competitor_id -> [judge_id -> score]
        $scoresMap = [];
        foreach ($allScores as $score) {
            if (!isset($scoresMap[$score['competitor_id']])) {
                $scoresMap[$score['competitor_id']] = [];
            }
            $scoresMap[$score['competitor_id']][$score['judge_id']] = $score['score'];
        }
        
        // 输出BOM以支持UTF-8
        echo "\xEF\xBB\xBF";
        
        // CSV表头
        $header = ['选手序号'];
        foreach ($judges as $judge) {
            $header[] = $judge['judge_name'] . '得分';
        }
        $header[] = '最高分';
        $header[] = '最低分';
        $header[] = '最终得分';
        
        // 输出表头
        echo implode(',', $header) . "\r\n";
        
        // 为每个选手生成一行数据
        foreach ($competitors as $competitor) {
            $row = [$competitor['competitor_number']];
            $competitorScores = [];
            
            // 获取该选手的所有评分
            foreach ($judges as $judge) {
                if (isset($scoresMap[$competitor['id']][$judge['id']])) {
                    $score = $scoresMap[$competitor['id']][$judge['id']];
                    $row[] = number_format($score, 2);
                    $competitorScores[] = $score;
                } else {
                    $row[] = '0';
                }
            }
            
            // 计算统计信息
            if (count($competitorScores) > 0) {
                $minScore = min($competitorScores);
                $maxScore = max($competitorScores);
                
                // 计算最终得分：如果是3个或以上评委，去掉最高分和最低分，计算平均分；否则计算所有评分的平均分
                if (count($competitorScores) >= 3) {
                    sort($competitorScores);
                    $middleScores = array_slice($competitorScores, 1, -1);
                    $finalScore = round(array_sum($middleScores) / count($middleScores), 2);
                } else {
                    $finalScore = round(array_sum($competitorScores) / count($competitorScores), 2);
                }
            } else {
                $minScore = 0;
                $maxScore = 0;
                $finalScore = 0;
            }
            
            $row[] = number_format($maxScore, 2);
            $row[] = number_format($minScore, 2);
            $row[] = number_format($finalScore, 2);
            
            // 输出数据行
            echo implode(',', $row) . "\r\n";
        }
        
        // 输出统计信息行
        echo "\r\n";
        echo "# 导出统计信息\r\n";
        $totalCompetitors = count($competitors);
        $scoredCompetitors = count(array_filter($competitors, function($comp) use ($scoresMap) {
            return isset($scoresMap[$comp['id']]) && count($scoresMap[$comp['id']]) > 0;
        }));
        
        echo "导出时间," . date('Y-m-d H:i:s') . "\r\n";
        echo "总选手数," . $totalCompetitors . "\r\n";
        echo "已评分选手数," . $scoredCompetitors . "\r\n";
        echo "未评分选手数," . ($totalCompetitors - $scoredCompetitors) . "\r\n";
        echo "总评委数," . count($judges) . "\r\n";
        
    } catch (Exception $e) {
        header("Content-Type: text/html; charset=UTF-8");
        echo "CSV导出失败: " . $e->getMessage();
    }
    exit;
}

// 检查是否为导出请求
$export = $_POST['export'] ?? $_GET['export'] ?? null;

if ($export === 'scores') {
    try {
        // 获取所有评分数据
        $query = "SELECT 
                    c.competitor_number,
                    j.judge_name,
                    s.score,
                    c.status as competitor_status,
                    s.created_at as score_time
                  FROM scores s
                  JOIN competitors c ON s.competitor_id = c.id
                  JOIN judges j ON s.judge_id = j.id
                  ORDER BY c.id, j.id";
        $stmt = $db->prepare($query);
        $stmt->execute();
        $scores = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 按选手分组计算统计数据
        $competitorStats = [];
        foreach ($scores as $score) {
            $competitorNum = $score['competitor_number'];
            if (!isset($competitorStats[$competitorNum])) {
                $competitorStats[$competitorNum] = [
                    'competitor_number' => $competitorNum,
                    'status' => $score['competitor_status'],
                    'scores' => [],
                    'judge_scores' => []
                ];
            }
            $competitorStats[$competitorNum]['scores'][] = $score['score'];
            $competitorStats[$competitorNum]['judge_scores'][] = [
                'judge' => $score['judge_name'],
                'score' => $score['score']
            ];
        }
        
        // 为每个选手计算统计信息
        foreach ($competitorStats as &$stats) {
            if (count($stats['scores']) > 0) {
                sort($stats['scores']);
                $stats['min_score'] = min($stats['scores']);
                $stats['max_score'] = max($stats['scores']);
                $stats['total_scores'] = count($stats['scores']);
                
                if (count($stats['scores']) >= 3) {
                    $middleScores = array_slice($stats['scores'], 1, -1);
                    $stats['average_score'] = round(array_sum($middleScores) / count($middleScores), 2);
                } else {
                    $stats['average_score'] = null;
                }
            } else {
                $stats['min_score'] = null;
                $stats['max_score'] = null;
                $stats['average_score'] = null;
                $stats['total_scores'] = 0;
            }
        }
        
        $exportData = [
            'export_time' => date('Y-m-d H:i:s'),
            'total_competitors' => count($competitorStats),
            'total_scores' => count($scores),
            'competitor_details' => array_values($competitorStats)
        ];
        
        echo json_encode(array(
            "success" => true,
            "export_data" => $exportData
        ));
        
    } catch (Exception $e) {
        echo json_encode(array(
            "success" => false,
            "message" => "导出失败: " . $e->getMessage()
        ));
    }
    exit;
}

// 处理推送选手请求
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents("php://input"));
    
    if (!empty($data->competitor_number)) {
        try {
            // 处理选手编号，根据格式判断赛道
            $inputNumber = $data->competitor_number;
            $targetNumber = $inputNumber;
            
            // 判断逻辑：3位数字格式(如001)视为就业赛道，2位数字格式(如01)视为成长赛道
            if (preg_match('/^\d{3}$/', $inputNumber)) {
                // 3位数字格式，直接使用作为就业赛道选手编号
                $targetNumber = $inputNumber;
            } elseif (preg_match('/^\d{2}$/', $inputNumber)) {
                // 2位数字格式，使用作为成长赛道选手编号
                $targetNumber = $inputNumber;
            }
            
            // 先将所有选手状态重置为waiting
            $query = "UPDATE competitors SET status = 'waiting'";
            $stmt = $db->prepare($query);
            $stmt->execute();
            
            // 将指定选手状态设置为scoring
            $query = "UPDATE competitors SET status = 'scoring' WHERE competitor_number = :competitor_number";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':competitor_number', $targetNumber);
            
            if ($stmt->execute()) {
                echo json_encode(array(
                    "success" => true,
                    "message" => "选手 " . $data->competitor_number . " 已推送到评委端"
                ));
            } else {
                echo json_encode(array(
                    "success" => false,
                    "message" => "推送失败"
                ));
            }
        } catch (Exception $e) {
            echo json_encode(array(
                "success" => false,
                "message" => "服务器错误: " . $e->getMessage()
            ));
        }
    } else {
        echo json_encode(array(
            "success" => false,
            "message" => "选手编号不能为空"
        ));
    }
} else {
    echo json_encode(array(
        "success" => false,
        "message" => "不支持的请求方法"
    ));
}
?>